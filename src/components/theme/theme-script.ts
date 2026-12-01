// Runs in <head> before first paint: applies a saved theme choice (data-theme for our CSS, and the
// color-scheme meta so the browser's own canvas and scrollbars match before the stylesheet loads).
// With nothing saved, the meta stays "light dark" and the OS preference applies.
// It also applies the show-card color variant saved by the last visit (lib/experiments.ts), so cards
// don't change color after PostHog loads.
export const themeScript = `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=t}if(localStorage.getItem("cards")==="rotating")document.documentElement.setAttribute("data-cards","rotating")}catch(e){}})()`;
