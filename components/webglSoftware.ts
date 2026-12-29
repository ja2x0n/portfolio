/** 소프트웨어 렌더러(SwiftShader 등)이면 true. 실제 GPU 기기에서는 false 를 반환한다. */
export function isSoftwareWebGL(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): boolean {
  try {
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const unmasked = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "")
      : "";
    const renderer = String(gl.getParameter(gl.RENDERER) ?? "");
    return /swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen/i.test(
      `${unmasked} ${renderer}`,
    );
  } catch {
    return false;
  }
}
