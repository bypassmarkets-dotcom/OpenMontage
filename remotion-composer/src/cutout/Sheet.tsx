import React from "react";
import { AbsoluteFill } from "remotion";
import type { Mouth } from "./motion";
import { C, Mood, NongWang, NongWangProps } from "./NongWang";
import { FONT } from "./Stage";

const BG = "#EFE3C8";
const HEAD = "250 20 500 660";

const Cell: React.FC<{ label: string; w: number; h: number; viewBox?: string } & NongWangProps> = ({ label, w, h, ...pose }) => (
  <div style={{ textAlign: "center" }}>
    <NongWang {...pose} style={{ width: w, height: h }} />
    <div style={{ fontWeight: 500, fontSize: 34, marginTop: 14 }}>{label}</div>
  </div>
);
const Row: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div style={{ marginTop: 74 }}>
    <div style={{ fontWeight: 700, fontSize: 50, marginBottom: 30, borderTop: `5px solid ${C.ink}`, paddingTop: 20 }}>{title}</div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>{children}</div>
  </div>
);

const MOODS: [Mood, string][] = [["calm", "ปกติ"], ["happy", "ดีใจ"], ["surprised", "ตกใจ"], ["thinking", "คิด"], ["sad", "เศร้า"], ["determined", "มุ่งมั่น"]];
const MOUTHS: [Mouth, string][] = [["smile", "ปิด"], ["half", "แง้ม"], ["open", "อ้า"], ["wide", "อ้ากว้าง"]];

export const Sheet: React.FC = () => (
  <AbsoluteFill style={{ background: BG, color: C.ink, fontFamily: FONT, padding: "90px 100px" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ width: 1080 }}>
        <div style={{ fontWeight: 700, fontSize: 200, lineHeight: 1.2 }}>น้องวัง</div>
        <div style={{ fontWeight: 700, fontSize: 56, color: C.trim, marginBottom: 26 }}>2D คัตเอาต์</div>
        <div style={{ fontWeight: 500, fontSize: 40, lineHeight: 1.6 }}>
          เด็กนักสำรวจ ผมทรงคลื่น 3 ลูก ผ้าพันคอลายตาราง และแผนที่ม้วนบนหลัง ทุกส่วนเป็นภาพแยกชิ้น จึงเปลี่ยนท่าและสีหน้าได้โดยไม่ต้องวาดใหม่ทั้งตัว
        </div>
      </div>
      <NongWang mood="happy" turn={0.5} armR={[132, 24]} handR="open" armL={[26, -62]} style={{ width: 860 }} light={{ tint: "#FFC27A", amount: 0.22, rim: "#FFF6D6", side: 1 }} />
    </div>
    <Row title="ชิ้นส่วน">
      <Cell label="ผม" w={330} h={260} viewBox="270 40 470 420" only="hair" />
      <Cell label="หัว" w={330} h={440} viewBox={HEAD} only="head" />
      <Cell label="ผ้าพันคอ" w={300} h={270} viewBox="345 590 310 270" only="scarf" />
      <Cell label="ลำตัว" w={330} h={340} viewBox="330 630 340 350" only="body" />
      <Cell label="แขน" w={170} h={400} viewBox="300 640 140 380" only="arm" armL={[4, 4]} />
      <Cell label="เป้และแผนที่" w={360} h={340} viewBox="270 560 460 370" only="pack" />
      <Cell label="ขา" w={200} h={400} viewBox="330 940 190 410" only="leg" />
    </Row>
    <Row title="สีหน้า">{MOODS.map(([mood, label]) => <Cell key={mood} label={label} w={350} h={462} viewBox={HEAD} only="head" mood={mood} />)}</Row>
    <div style={{ display: "flex", gap: 90 }}>
      <div style={{ flex: 1.25 }}>
        <Row title="ปากตอนพูด วนทุก 4 ถึง 5 เฟรม">{MOUTHS.map(([mouth, label]) => <Cell key={mouth} label={label} w={262} h={330} viewBox={HEAD} only="head" mouth={mouth} />)}</Row>
      </div>
      <div style={{ flex: 1 }}>
        <Row title="หันหน้าและกะพริบตา">
          <Cell label="ซ้าย" w={250} h={330} viewBox={HEAD} only="head" turn={-1} />
          <Cell label="ขวา" w={250} h={330} viewBox={HEAD} only="head" turn={1} />
          <Cell label="กะพริบ" w={250} h={330} viewBox={HEAD} only="head" blink={1} />
        </Row>
      </div>
    </div>
    <Row title="ท่าทาง">
      <Cell label="ยืน" w={400} h={600} />
      <Cell label="เดิน" w={400} h={600} turn={0.9} feet={1} mood="happy" legL={17} legR={-17} armL={[-8, 12]} armR={[34, 12]} bodyTilt={2} hairSway={-6} />
      <Cell label="ชี้" w={400} h={600} turn={0.6} armR={[132, 20]} handR="point" />
      <Cell label="คิด" w={400} h={600} mood="thinking" turn={-0.3} headTilt={-5} armL={[26, -62]} armR={[26, -62]} />
      <Cell label="ตกใจ" w={400} h={600} mood="surprised" armL={[62, 84]} armR={[62, 84]} handL="open" handR="open" headDrop={-6} />
    </Row>
    <Row title="สี">
      {([["ผม", C.hair], ["ปลายผม", C.hairTip], ["ผิว", C.skin], ["เสื้อ", C.shirt], ["ขลิบ", C.trim], ["ผ้าพันคอ", C.scarfA], ["กางเกง", C.shorts], ["รองเท้า", C.shoe], ["เส้น", C.ink]] as const).map(([name, hex]) => (
        <div key={name} style={{ width: 226 }}>
          <div style={{ height: 110, background: hex, borderRadius: 10 }} />
          <div style={{ fontWeight: 700, fontSize: 32, marginTop: 10 }}>{name}</div>
          <div style={{ fontWeight: 500, fontSize: 28 }}>{hex}</div>
        </div>
      ))}
    </Row>
  </AbsoluteFill>
);
