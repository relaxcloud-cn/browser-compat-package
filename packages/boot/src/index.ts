export interface BootScriptOptions {
  globalName?: string;
  unsupportedClassName?: string;
  message?: string;
  bannerId?: string;
}

export function createCompatBootScript(options: BootScriptOptions = {}): string {
  const globalName = options.globalName ?? "__BROWSER_COMPAT_BOOT__";
  const unsupportedClassName = options.unsupportedClassName ?? "compat-boot-unsupported";
  const bannerId = options.bannerId ?? "browser-compat-boot-banner";
  const message =
    options.message ??
    "This browser is missing required capabilities. Please upgrade your browser.";

  return `(function(){var w=window;var d=document;var c=${JSON.stringify(
    unsupportedClassName,
  )};var id=${JSON.stringify(bannerId)};var msg=${JSON.stringify(
    message,
  )};var g=${JSON.stringify(
    globalName,
  )};function ok(){return !!(w.Promise&&w.fetch&&w.AbortController&&w.URL&&d&&d.documentElement&&d.documentElement.classList);}function show(){try{d.documentElement.classList.add(c);if(d.getElementById(id)){return;}var el=d.createElement("div");el.id=id;el.setAttribute("role","alert");el.style.cssText="position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:12px 16px;background:#7f1d1d;color:#fff;font:14px/1.4 sans-serif;";el.appendChild(d.createTextNode(msg));(d.body||d.documentElement).appendChild(el);}catch(e){}}w[g]={supported:ok()};if(!w[g].supported){show();}})();`;
}
