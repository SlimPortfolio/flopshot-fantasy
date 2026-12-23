/** "light" / "dark" are explicit choices; no saved value means follow the device. */
export const THEME_KEY = "theme";

/** Runs in <head> before paint. Keep it dependency-free and tiny. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
