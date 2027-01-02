import { useLayoutEffect, type RefObject } from "react";
import { useLocation } from "react-router-dom";
import { readRecentPractice, storeRecentPractice, type PracticeConfig } from "../lib/practiceHistory";
import workspaceCss from "../styles/game-workspace.css?raw";

const startSelector = "#tea-start,#tea-retry,#start,#startBtn,#startChallengeBtn,#overlayStart,#restart,#retry,#reset,#btnStart,[data-testid='btn-start']";
const roleSelector = "select#tea-role,select#role,select#actor,select#roleSelect,select[data-testid='role-select']";
const modeSelector = "select#tea-mode,select#mode,select#modeSelect,select[data-testid='mode-select']";
const safeSettingsButtons = new Set(["reroll","random","new","seedRandom","shuffle","guided","challenge","demo","theme"]);

function roleControl(doc: Document) { return doc.querySelector<HTMLSelectElement>("select#tea-role") ?? doc.querySelector<HTMLSelectElement>(roleSelector); }
function modeControl(doc: Document) { return doc.querySelector<HTMLSelectElement>("select#tea-mode") ?? doc.querySelector<HTMLSelectElement>(modeSelector); }
function roleValue(doc: Document) {
  return roleControl(doc)?.value
    ?? doc.querySelector<HTMLElement>("#rolePills button[aria-pressed=true],button[data-role][aria-pressed=true]")?.dataset.role;
}
function modeValue(doc: Document) {
  const select = modeControl(doc);
  if (select && select.value) return select.value;
  const pressed = doc.querySelector<HTMLElement>("#guided[aria-pressed=true],#challenge[aria-pressed=true],#demo[aria-pressed=true],#modeSeg button[aria-pressed=true]");
  if (pressed) return pressed.dataset.mode || pressed.id;
  const hints = doc.querySelector<HTMLInputElement>("#hints");
  return hints ? hints.checked ? "hints" : "challenge" : undefined;
}
function applySelect(doc: Document, selector: string, value?: string) {
  const node = selector === roleSelector ? roleControl(doc) : modeControl(doc);
  if (!value || !node || ![...node.options].some(option => option.value === value)) return false;
  if (node.value !== value) {
    node.value = value;
    node.dispatchEvent(new Event("change", { bubbles: true }));
  }
  return true;
}
function restoreConfig(doc: Document, config: PracticeConfig) {
  if (!applySelect(doc, roleSelector, config.role) && config.role) {
    const button = [...doc.querySelectorAll<HTMLButtonElement>("button[data-role]")].find(item => item.dataset.role === config.role);
    if (button && button.getAttribute("aria-pressed") !== "true") button.click();
  }
  if (!applySelect(doc, modeSelector, config.mode) && config.mode) {
    const mode = config.mode;
    const button = [...doc.querySelectorAll<HTMLButtonElement>("#guided,#challenge,#demo,#modeSeg button[data-mode]")].find(item => item.id === mode || item.dataset.mode === mode);
    const hints = doc.querySelector<HTMLInputElement>("#hints");
    if (button && button.getAttribute("aria-pressed") !== "true") button.click();
    else if (hints && (mode === "hints" || mode === "challenge") && hints.checked !== (mode === "hints")) hints.click();
  }
}

/** The portal observes the existing same-origin control surface. New controls
 * change only presentation; resume never triggers the Start / Retry button. */
export function useGameWorkspace(frameRef: RefObject<HTMLIFrameElement | null>, title: string, source: string) {
  const { pathname, search } = useLocation();
  const resume = new URLSearchParams(search).get("resume") === "1";
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let disconnect = () => {};
    const connect = () => {
      disconnect();
      let doc: Document | null;
      try { doc = frame.contentDocument; if (frame.contentWindow?.location.origin !== location.origin) return; } catch { return; }
      if (!doc?.body || !doc.head) return;
      const childDoc = doc;
      const root = childDoc.documentElement;
      const style = childDoc.createElement("style");
      style.id = "portal-workspace-style";
      style.textContent = workspaceCss;
      childDoc.head.append(style);
      root.dataset.portalWorkspace = "true";
      const motion = () => { root.dataset.portalMotion = document.documentElement.dataset.motion || "normal"; };
      motion();
      const motionObserver = new MutationObserver(motion);
      motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
      const prior = resume ? readRecentPractice() : null;
      let initialized = false;
      let active = false;
      let setup: HTMLElement | null = null;
      let toggle: HTMLButtonElement | null = null;
      let timer = 0;
      const capture = () => {
        const role = roleValue(childDoc), mode = modeValue(childDoc);
        const roleLabel = roleControl(childDoc)?.selectedOptions[0]?.textContent?.trim()
          ?? childDoc.querySelector<HTMLElement>("#rolePills button[aria-pressed=true],button[data-role][aria-pressed=true]")?.textContent?.trim();
        const modeLabel = modeControl(childDoc)?.selectedOptions[0]?.textContent?.trim()
          ?? childDoc.querySelector<HTMLElement>("#guided[aria-pressed=true],#challenge[aria-pressed=true],#demo[aria-pressed=true],#modeSeg button[aria-pressed=true]")?.textContent?.trim();
        storeRecentPractice(pathname, title, { ...(role ? {role,roleLabel} : {}), ...(mode ? {mode,modeLabel} : {}) });
      };
      const setCollapsed = (collapsed: boolean) => {
        root.dataset.workspaceSetup = collapsed ? "collapsed" : "expanded";
        if (toggle) {
          toggle.setAttribute("aria-expanded", String(!collapsed));
          toggle.textContent = collapsed ? "顯示練習設定" : "收合練習設定";
        }
      };
      const findSetup = () => {
        if (setup?.isConnected) return;
        // TEA 2D already has its own settings disclosure; preserve it.
        if (childDoc.body.dataset.teaShell || childDoc.querySelector("#tea-settings-open")) return;
        const candidate = [...childDoc.querySelectorAll<HTMLElement>("body > .controls,main > .controls,#fru-root > .controls,#fru-root > header .controls,#uwu-root > .controls,body > #root > .controls")]
          .find(node => node.querySelector(roleSelector) && node.querySelector(modeSelector));
        if (!candidate || candidate.querySelector("canvas")) return;
        setup = candidate;
        setup.id ||= "portal-workspace-setup";
        setup.classList.add("workspace-settings");
        for (const item of [...setup.children]) {
          if (item.tagName === "LABEL" && !item.querySelector("button")) item.setAttribute("data-workspace-setting", "");
          if (item.tagName === "BUTTON" && safeSettingsButtons.has(item.id)) item.setAttribute("data-workspace-setting", "");
        }
        toggle = childDoc.createElement("button");
        toggle.type = "button";
        toggle.className = "workspace-setup-toggle";
        toggle.setAttribute("aria-controls", setup.id);
        toggle.hidden = !active;
        toggle.style.setProperty("display", "none", "important");
        setup.before(toggle);
        toggle.addEventListener("click", () => setCollapsed(root.dataset.workspaceSetup !== "collapsed"));
        setCollapsed(false);
      };
      const start = () => {
        active = true;
        capture();
        findSetup();
        if (toggle) {
          toggle.hidden = false;
          toggle.style.removeProperty("display");
          setCollapsed(true);
        }
      };
      const click = (event: MouseEvent) => {
        const target = event.target as Element | null;
        if (target?.closest?.(startSelector)) {
          // Original handler remains authoritative; capture after event
          // processing, including role gates and native selected controls.
          window.clearTimeout(timer);
          timer = window.setTimeout(start, 40);
        } else if (active && target?.closest?.("#guided,#challenge,#demo,#rolePills button,#modeSeg button[data-mode]")) {
          window.clearTimeout(timer); timer = window.setTimeout(capture, 40);
        }
      };
      const change = (event: Event) => {
        const target = event.target as Element | null;
        if (active && target?.matches?.(roleSelector + "," + modeSelector + ",#hints")) capture();
      };
      const shortcut = (event: KeyboardEvent) => {
        const target = event.target as Element | null;
        if (event.defaultPrevented || event.isComposing || event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey ||
            target?.closest?.("input,textarea,select,[contenteditable],dialog")) return;
        event.preventDefault();
        window.dispatchEvent(new Event("raid-quick-search"));
      };
      childDoc.addEventListener("click", click, true);
      childDoc.addEventListener("change", change);
      childDoc.addEventListener("keydown", shortcut, true);
      const discover = () => {
        findSetup();
        if (!initialized && (childDoc.body.dataset.teaShell ? childDoc.querySelector("#tea-role option") : roleControl(childDoc)?.querySelector("option") || childDoc.querySelector("button[data-role]"))) {
          initialized = true;
          if (prior?.path === pathname) restoreConfig(childDoc, prior);
        }
        if (initialized && (setup || childDoc.body.dataset.teaShell)) observer.disconnect();
      };
      const observer = new MutationObserver(discover);
      observer.observe(childDoc.body, { subtree: true, childList: true });
      const discoveryTimeout = window.setTimeout(() => observer.disconnect(), 12000);
      discover();
      disconnect = () => {
        observer.disconnect(); motionObserver.disconnect();
        window.clearTimeout(discoveryTimeout); window.clearTimeout(timer);
        childDoc.removeEventListener("click", click, true);
        childDoc.removeEventListener("change", change);
        childDoc.removeEventListener("keydown", shortcut, true);
        style.remove(); toggle?.remove();
        if (setup) { setup.classList.remove("workspace-settings"); setup.querySelectorAll("[data-workspace-setting]").forEach(el => el.removeAttribute("data-workspace-setting")); }
        delete root.dataset.portalWorkspace; delete root.dataset.portalMotion; delete root.dataset.workspaceSetup;
      };
    };
    frame.addEventListener("load", connect);
    connect();
    return () => { disconnect(); frame.removeEventListener("load", connect); };
  }, [frameRef, title, source, pathname, resume]);
}
