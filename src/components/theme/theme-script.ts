// Runs in <head> before first paint: applies a saved theme choice; with none saved the OS preference applies via CSS.
export const themeScript = `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
