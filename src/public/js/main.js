console.log("Basic frontend javascript file");

// Demo admin is read-only: the server answers 403 + demo:true.
// Show that message once and stop here, so the page's generic "failed" alert does not follow.
if (window.axios) {
  axios.interceptors.response.use(undefined, (err) => {
    const data = err && err.response && err.response.data;
    if (data && data.demo) {
      alert(data.message);
      return new Promise(() => {});
    }
    return Promise.reject(err);
  });
}
