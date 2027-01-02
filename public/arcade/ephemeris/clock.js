// How the GPU keeps up: what a frame takes it, and which pictures it has not painted yet.

export function createClock(gl, programs) {
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = [], owed = [];
  let took = null;
  const clock = {
    /** ms the GPU took for a frame lately, by its own clock, or null where it does not say. */
    get took() { return took; },
    /** Times one frame in three, and reads what is ready of those before. */
    timed(frame, work) {
      if (!timer) return work();
      while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = asked.shift();
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) took = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 || null;
        gl.deleteQuery(q);
      }
      if (frame % 3 || asked.length > 4) return work();
      const q = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
      work();
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      asked.push(q);
    },
    /** Marks the end of a frame. Only for frames the browser asks for: a fence is not
     *  seen to pass before the page has gone back to it. */
    owe() { const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (fence) owed.push({ fence, since: performance.now() }); }, // (none of a GPU that is lost)
    /** True while the GPU is stuck on something, this page's or another's. More
     *  work would only pile up, and the page would have to wait for room. */
    behind() {
      while (owed.length && gl.getSyncParameter(owed[0].fence, gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(owed.shift().fence);
      return programs.busy > 30 || (owed.length > 1 && performance.now() - owed[0].since > 120);
    },
    /** How many pictures are on their way. */
    queued() { clock.behind(); return owed.length; },
  };
  return clock;
}
