"""Loopback bridge for the Backlot board.

Backlot deliberately binds to 127.0.0.1 and rejects any Host header that is
not 127.0.0.1/localhost (DNS-rebinding protection in backlot/server.py). That
is correct for a local dev machine, but it means a sandboxed / remote preview
URL cannot reach the board at all.

This proxy listens on 0.0.0.0:<listen_port> and forwards raw TCP to the
Backlot server, rewriting only the Host header to 127.0.0.1:<upstream_port>
so the request passes TrustedHostMiddleware unchanged otherwise.

Everything else — SSE event streams, chunked responses, websockets — is
relayed byte-for-byte, so the board's live watcher keeps working.

    python scripts/backlot_proxy.py [--listen 4751] [--upstream 4750]

Backlot itself stays loopback-only; this is the only exposed socket.
"""

from __future__ import annotations

import argparse
import asyncio
import re

# Only the Host header is touched; nothing else in the request is rewritten.
# The line terminator is \r\n, so do NOT anchor with '$' (MULTILINE '$' sits
# before '\n' and '[^\r\n]*' cannot consume the '\r' — the pattern would never
# match). Match the value up to (but not including) the CRLF instead.
_HOST_RE = re.compile(rb"^(Host:)[^\r\n]*", re.IGNORECASE | re.MULTILINE)


async def _relay(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    try:
        while True:
            data = await reader.read(65536)
            if not data:
                break
            writer.write(data)
            await writer.drain()
    except (ConnectionResetError, BrokenPipeError, asyncio.IncompleteReadError):
        pass
    finally:
        try:
            writer.close()
        except Exception:  # pragma: no cover - socket already gone
            pass


async def _handle(
    client_reader: asyncio.StreamReader,
    client_writer: asyncio.StreamWriter,
    host: str,
    port: int,
) -> None:
    upstream_reader = upstream_writer = None
    try:
        # Buffer until the request head (ends with \r\n\r\n) so the Host
        # header can be rewritten before anything is forwarded.
        head = bytearray()
        while b"\r\n\r\n" not in head:
            chunk = await client_reader.read(4096)
            if not chunk:
                return
            head += chunk
            if len(head) > 65536:
                return

        upstream_reader, upstream_writer = await asyncio.open_connection(host, port)
        # group(1) is "Host:" — append the value only, or the header ends up
        # as "Host:: ..." and Starlette rejects the request with 400.
        rewritten = _HOST_RE.sub(
            lambda m: m.group(1) + b" 127.0.0.1:%d" % port,
            bytes(head),
            count=1,
        )
        upstream_writer.write(rewritten)
        await upstream_writer.drain()

        await asyncio.gather(
            _relay(client_reader, upstream_writer),
            _relay(upstream_reader, client_writer),
        )
    except (ConnectionResetError, BrokenPipeError, asyncio.IncompleteReadError):
        pass
    finally:
        for w in (upstream_writer, client_writer):
            if w is not None:
                try:
                    w.close()
                except Exception:  # pragma: no cover
                    pass


async def _main(listen_port: int, upstream_port: int) -> None:
    server = await asyncio.start_server(
        lambda r, w: _handle(r, w, "127.0.0.1", upstream_port),
        host="0.0.0.0",
        port=listen_port,
    )
    print(
        f"backlot proxy: 0.0.0.0:{listen_port} -> 127.0.0.1:{upstream_port}",
        flush=True,
    )
    async with server:
        await server.serve_forever()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--listen", type=int, default=4751)
    parser.add_argument("--upstream", type=int, default=4750)
    args = parser.parse_args()
    try:
        asyncio.run(_main(args.listen, args.upstream))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
