/*
  Layers in, MP4 out: moves the pieces of a channel picture and writes them as a silent H.264 film, inside the Worker.
  Encoder and container: minih264 and minimp4 by lieff, public domain (CC0). Build: scripts/film/build.sh
*/
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define H264E_MAX_THREADS 0
#define H264E_SVC_API 0
#define MINIH264_IMPLEMENTATION
#include "minih264e.h"
#define bs_t mp4_bs_t
#define nal_put_esc mp4_nal_put_esc
#define MINIMP4_IMPLEMENTATION
#include "minimp4.h"
#define X __attribute__((visibility("default")))

static int W, H, FPS, QP; static uint8_t *base, *cv, *yuv; static H264E_persist_t *enc; static H264E_scratch_t *scr; static MP4E_mux_t *mux; static mp4_h26x_writer_t wr;
static uint8_t *out; static size_t cap, len;
static int put(int64_t at, const void *b, size_t n, void *t) { (void)t; size_t end = (size_t)at + n; if (end > cap) { size_t c = cap ? cap * 2 : 1 << 20; while (c < end) c *= 2; uint8_t *p = realloc(out, c); if (!p) return 1; out = p; cap = c; } memcpy(out + at, b, n); if (end > len) len = end; return 0; }

X uint8_t *mem(int n) { return malloc(n); }
X void drop(uint8_t *p) { free(p); }
/** Width and height are multiples of 16. */
X int start(int w, int h, int fps, int qp) {
  W = w; H = h; FPS = fps; QP = qp; len = 0; base = malloc(w * h * 4); cv = malloc(w * h * 4); yuv = malloc(w * h * 3 / 2); if (!base || !cv || !yuv) return 0;
  H264E_create_param_t p; memset(&p, 0, sizeof p); p.width = w; p.height = h; p.gop = fps * 2; p.const_input_flag = 1;
  int a, b; if (H264E_sizeof(&p, &a, &b)) return 0; enc = malloc(a); scr = malloc(b); if (!enc || !scr || H264E_init(enc, &p)) return 0;
  mux = MP4E_open(0, 0, 0, put); return mux && mp4_h26x_write_init(&wr, mux, w, h, 0) == MP4E_STATUS_OK;
}
X uint8_t *ground(void) { return base; }
X uint8_t *canvas(void) { return cv; }
X void begin(void) { memcpy(cv, base, W * H * 4); }
static inline int cl(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
/** Draws a layer (premultiplied RGBA) with the matrix a b c d e f (layer to canvas), alpha 0 to 1; smooth at the edges. */
X void lay(const uint8_t *s, int w, int h, float a, float b, float c, float d, float e, float f, float alpha) {
  if (alpha <= 0) return; int al = (int)(alpha * 256 + 0.5f); if (al > 256) al = 256;
  if (a == 1 && b == 0 && c == 0 && d == 1 && e == floorf(e) && f == floorf(f)) {
    int ox = (int)e, oy = (int)f, x0 = ox < 0 ? -ox : 0, x1 = ox + w > W ? W - ox : w;
    for (int y = oy < 0 ? -oy : 0; y < h && y + oy < H; y++) { const uint8_t *p = s + (y * w + x0) * 4; uint8_t *q = cv + ((y + oy) * W + x0 + ox) * 4;
      for (int x = x0; x < x1; x++, p += 4, q += 4) { int k = p[3]; if (!k) continue; if (k == 255 && al == 256) { q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; continue; } int i = 255 - (k * al >> 8); for (int j = 0; j < 3; j++) q[j] = cl((p[j] * al >> 8) + (q[j] * i + 127) / 255, 0, 255); } }
    return;
  }
  float det = a * d - b * c; if (fabsf(det) < 1e-5f) return; float ia = d / det, ib = -b / det, ic = -c / det, id = a / det;
  float xs[4] = {0, w, 0, w}, ys[4] = {0, 0, h, h}, lx = 1e9, ly = 1e9, hx = -1e9, hy = -1e9;
  for (int k = 0; k < 4; k++) { float X_ = a * xs[k] + c * ys[k] + e, Y_ = b * xs[k] + d * ys[k] + f; if (X_ < lx) lx = X_; if (X_ > hx) hx = X_; if (Y_ < ly) ly = Y_; if (Y_ > hy) hy = Y_; }
  int x0 = cl((int)floorf(lx) - 1, 0, W), x1 = cl((int)ceilf(hx) + 1, 0, W), y0 = cl((int)floorf(ly) - 1, 0, H), y1 = cl((int)ceilf(hy) + 1, 0, H);
  int du = (int)(ia * 65536), dv = (int)(ib * 65536);
  for (int y = y0; y < y1; y++) {
    float px = x0 + 0.5f - e, py = y + 0.5f - f; int64_t u = (int64_t)((ia * px + ic * py - 0.5f) * 65536), v = (int64_t)((ib * px + id * py - 0.5f) * 65536); uint8_t *q = cv + (y * W + x0) * 4;
    for (int x = x0; x < x1; x++, u += du, v += dv, q += 4) {
      int iu = (int)(u >> 16), iv = (int)(v >> 16); if (iu < -1 || iv < -1 || iu >= w || iv >= h) continue; int fu = (u >> 8) & 255, fv = (v >> 8) & 255; static const uint8_t none[4] = {0, 0, 0, 0};
      const uint8_t *p00 = iu >= 0 && iv >= 0 ? s + (iv * w + iu) * 4 : none, *p10 = iu + 1 < w && iv >= 0 ? s + (iv * w + iu + 1) * 4 : none, *p01 = iu >= 0 && iv + 1 < h ? s + ((iv + 1) * w + iu) * 4 : none, *p11 = iu + 1 < w && iv + 1 < h ? s + ((iv + 1) * w + iu + 1) * 4 : none;
      int k00 = (256 - fu) * (256 - fv), k10 = fu * (256 - fv), k01 = (256 - fu) * fv, k11 = fu * fv, m[4]; for (int j = 0; j < 4; j++) m[j] = ((p00[j] * k00 + p10[j] * k10 + p01[j] * k01 + p11[j] * k11) >> 16) * al >> 8;
      if (!m[3]) continue; int i = 255 - m[3]; for (int j = 0; j < 3; j++) q[j] = cl(m[j] + (q[j] * i + 127) / 255, 0, 255);
    }
  }
}
/** The box that holds everything drawn: x0, y0, x1, y1 as four numbers, in `r`. */
X int box(const uint8_t *s, int w, int h, int *r) {
  int x0 = w, y0 = h, x1 = 0, y1 = 0; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (s[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; }
  r[0] = x0; r[1] = y0; r[2] = x1; r[3] = y1; return x1 > x0;
}
X int frame(void) {
  int hw = W / 2; uint8_t *Y = yuv, *U = yuv + W * H, *V = U + hw * (H / 2);
  for (int y = 0; y < H; y++) { const uint8_t *p = cv + y * W * 4; uint8_t *o = Y + y * W; for (int x = 0; x < W; x++, p += 4) o[x] = (uint8_t)((47 * p[0] + 157 * p[1] + 16 * p[2] + 4224) >> 8); }
  for (int y = 0; y < H / 2; y++) { const uint8_t *p = cv + y * 2 * W * 4, *q = p + W * 4; for (int x = 0; x < hw; x++, p += 8, q += 8) { int r = p[0] + p[4] + q[0] + q[4], g = p[1] + p[5] + q[1] + q[5], b = p[2] + p[6] + q[2] + q[6]; U[y * hw + x] = (uint8_t)((-26 * r - 87 * g + 112 * b + 131584) >> 10); V[y * hw + x] = (uint8_t)((112 * r - 102 * g - 10 * b + 131584) >> 10); } }
  H264E_io_yuv_t io; io.yuv[0] = Y; io.yuv[1] = U; io.yuv[2] = V; io.stride[0] = W; io.stride[1] = io.stride[2] = hw;
  H264E_run_param_t rp; memset(&rp, 0, sizeof rp); rp.encode_speed = 6; rp.qp_min = rp.qp_max = QP; int size = 0; uint8_t *data = 0;
  if (H264E_encode(enc, scr, &rp, &io, &data, &size)) return 0;
  // One picture can hold several units (settings, then the picture); the container wants them one by one.
  return mp4_h26x_write_nal(&wr, data, size, 90000 / FPS) == MP4E_STATUS_OK;
}
X int finish(void) { MP4E_close(mux); mp4_h26x_write_close(&wr); free(enc); free(scr); free(base); free(cv); free(yuv); return (int)len; }
X uint8_t *result(void) { return out; }
