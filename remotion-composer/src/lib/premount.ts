/**
 * How long before its first frame a <Sequence> is mounted, hidden, so its media is ready when it
 * appears. Preview only: Remotion ignores premounting while rendering. 2s is the Studio's own default;
 * @remotion/player defaults to 0, so it has to be asked for.
 */
export const PREMOUNT_SECONDS = 2;
