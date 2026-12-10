/**
 * AdVantage: editor workspace.
 *
 * Shared editor tools: Setup, Content, and Design tabs, the preview size switcher (fit, desktop,
 * tablet, mobile), the expanded preview, and a contrast warning for the text and background colors.
 */

import { contrastRatio } from "../utils/colors.js";
import { element, notify } from "../components/ui.js";
import { buildPreviewUrl } from "../utils/urls.js";

/**
 * Uploaded images are saved as data URLs in the same field as a typed image URL. Instead of a
 * long "data:image/webp;base64,…" string, the field then shows a thumbnail with a Remove button.
 */
function showUploadedImages(form) {
  for (const input of form.querySelectorAll('input[type="text"][id$="-url"]')) {
    if (!/image|logo/.test(input.id)) continue;

    const chip = element("div", "upload-chip");
    const thumb = element("img", "upload-chip__thumb");
    thumb.alt = "";
    const remove = element("button", "upload-chip__remove", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove the uploaded image");
    chip.append(thumb, element("span", "", "Uploaded image"), remove);
    input.after(chip);

    const sync = () => {
      const uploaded = input.value.startsWith("data:");
      input.hidden = uploaded;
      chip.hidden = !uploaded;
      if (uploaded) thumb.src = input.value;
      else thumb.removeAttribute("src");
    };
    remove.addEventListener("click", () => {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });
    input.addEventListener("input", sync);
    sync();
  }
}

/**
 * Organizes an editor form into Setup, Content, and Design tabs without changing its fields,
 * values, or page event handlers.
 */
export function initEditorWorkspace(form, type) {
  if (!form) return;
  showUploadedImages(form);

  // --- Setup, Content, and Design tabs ---
  const sections = [...form.querySelectorAll(":scope > section")];
  const tablist = element("div", "editor-tabs");
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", "Editor settings");
  const groups = ["Setup", "Content", "Design"].map((label, index) => {
    const panel = element("div", "editor-tab-panel");
    panel.id = `${form.id}-panel-${index}`;
    panel.setAttribute("role", "tabpanel");
    panel.tabIndex = 0;
    const tab = element("button", "editor-tab", label);
    tab.type = "button";
    tab.id = `${form.id}-tab-${index}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("aria-labelledby", tab.id);
    tablist.append(tab);
    return { tab, panel };
  });
  const choose = (index) =>
    groups.forEach((group, at) => {
      const selected = at === index;
      group.tab.setAttribute("aria-selected", String(selected));
      group.tab.tabIndex = selected ? 0 : -1;
      group.panel.hidden = !selected;
    });
  groups.forEach((group, index) => {
    group.tab.addEventListener("click", () => choose(index));
    group.tab.addEventListener("keydown", (event) => {
      let next = index;
      if (event.key === "ArrowRight") next = (index + 1) % groups.length;
      else if (event.key === "ArrowLeft")
        next = (index + groups.length - 1) % groups.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = groups.length - 1;
      else return;
      event.preventDefault();
      choose(next);
      groups[next].tab.focus();
    });
  });
  for (const section of sections) {
    const heading =
      section.querySelector("h3")?.textContent.toLowerCase() || "";
    const target = /general/.test(heading)
      ? 0
      : /background|styles|placement/.test(heading)
        ? 2
        : 1;
    groups[target].panel.append(section);
  }
  // Hero color controls belong with appearance, even when their original markup was in Content.
  const colors = [...groups[1].panel.querySelectorAll('input[type="color"]')];
  if (colors.length) {
    const appearance = element("section");
    appearance.append(
      element(
        "h3",
        "editor-section-subtitle",
        type === "landingPages" ? "Hero colors" : "Promotion colors",
      ),
    );
    for (const input of colors) {
      const row = input.closest(".form-row");
      if (row) appearance.append(row);
    }
    groups[2].panel.prepend(appearance);
  }
  form.querySelectorAll(":scope > hr").forEach((node) => node.remove());
  const anchor = form.querySelector(".editor-actions,.form-global-error");
  form.insertBefore(tablist, form.firstChild);
  for (const group of groups) form.insertBefore(group.panel, anchor);
  choose(0);

  // --- Validation errors and upload hints ---
  document.addEventListener("editor:invalid", () => {
    const error = [...form.querySelectorAll(".field-error")].find((node) =>
      node.textContent.trim(),
    );
    const panel = error?.closest(".editor-tab-panel");
    const index = groups.findIndex((group) => group.panel === panel);
    if (index >= 0) choose(index);
    const input = error
      ?.closest(".form-row")
      ?.querySelector("input,textarea,select");
    if (input) {
      input.setAttribute("aria-invalid", "true");
      if (error.id) input.setAttribute("aria-describedby", error.id);
      input.focus();
    } else
      form
        .querySelector('[role="alert"]:not([hidden])')
        ?.scrollIntoView({ block: "center" });
  });
  form.addEventListener("input", (event) =>
    event.target.removeAttribute("aria-invalid"),
  );
  form.querySelectorAll('input[type="file"]').forEach((input) => {
    const note = element(
      "small",
      "editor-upload-hint",
      "JPG, PNG, WebP or GIF · up to 2 MB. Images are resized for browser storage.",
    );
    note.id = `${input.id}-hint`;
    input.setAttribute("aria-describedby", note.id);
    input.after(note);
  });

  // --- Contrast warning ---
  const foreground = form.querySelector(
    "#newsletter-text-color,#hero-text-color",
  );
  const background = form.querySelector("#newsletter-bg-color,#hero-bg-color");
  if (foreground && background) {
    const feedback = element("p", "contrast-feedback");
    feedback.setAttribute("role", "status");
    groups[2].panel.prepend(feedback);
    const check = () => {
      const ratio = contrastRatio(foreground.value, background.value);
      feedback.textContent =
        ratio < 4.5
          ? "Low text contrast. Adjust the text or background color for easier reading."
          : "Text contrast looks good for normal-sized text.";
      feedback.classList.toggle("is-low", ratio < 4.5);
    };
    form.addEventListener("input", check);
    form.addEventListener("change", check);
    check();
  }

  // --- Responsive preview frame ---
  const previewCard = document.querySelector(".editor-preview-card");
  const root = previewCard?.querySelector(
    "#landing-preview,#newsletter-preview,#banner-preview",
  );
  if (!root) return;
  const heading = previewCard.querySelector("h2");
  const toolbar = element("div", "preview-toolbar");
  const buttons = element("div", "preview-devices");
  buttons.setAttribute("role", "group");
  buttons.setAttribute("aria-label", "Preview viewport");
  const output = element("span", "preview-width");
  output.setAttribute("aria-live", "polite");
  const frame = element("iframe", "device-frame");
  frame.title = `${type === "landingPages" ? "Landing page" : type === "newsletters" ? "Newsletter" : "Banner"} responsive preview`;
  // Opaque origin: preview scripts cannot read the editor, account, or storage.
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("referrerpolicy", "no-referrer");
  const stage = element("div", "device-stage"),
    holder = element("div", "device-holder");
  holder.append(frame);
  stage.append(holder);
  stage.dataset.previewType = type;
  stage.tabIndex = 0;
  stage.setAttribute("role", "region");
  stage.setAttribute("aria-label", "Scrollable preview canvas");
  const link = element(
    "button",
    "btn btn-secondary btn-small",
    "Open saved preview",
  );
  link.type = "button";
  link.addEventListener("click", () => {
    if (document.querySelector(".editor-save-state.is-dirty")) {
      notify(
        "Save your changes first. The full preview shows the last saved version.",
        { error: true },
      );
      return;
    }
    const params = new URLSearchParams(location.search);
    window.open(
      buildPreviewUrl(type, params.get("campaignId"), params.get("assetId")),
      "_blank",
      "noopener,noreferrer",
    );
  });
  const note = element(
    "p",
    "preview-help",
    "Live layout preview. Buttons are visual here. Open the saved preview to test supported interactions.",
  );

  // --- Expanded preview ---
  const expand = element("button", "preview-expand", "Expand preview");
  expand.type = "button";
  expand.setAttribute("aria-pressed", "false");
  const dialog = element("dialog", "preview-dialog");
  dialog.setAttribute("aria-label", "Expanded responsive preview");
  document.body.append(dialog);
  const home = document.createComment("Preview card position");
  previewCard.before(home);
  let expanded = false;
  function toggleExpanded(next) {
    if (next === expanded) return;
    expanded = next;
    previewCard.classList.toggle("is-expanded", next);
    document.documentElement.classList.toggle("has-preview-focus", next);
    expand.textContent = next ? "Close expanded preview" : "Expand preview";
    expand.setAttribute("aria-pressed", String(next));
    if (next) {
      dialog.append(previewCard);
      dialog.showModal();
    } else {
      dialog.close();
      home.after(previewCard);
    }
    scale();
    stage.scrollTop = 0;
    expand.focus({ preventScroll: true });
  }
  expand.addEventListener("click", () => toggleExpanded(!expanded));
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    toggleExpanded(false);
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) toggleExpanded(false);
  });
  frame.tabIndex = -1;
  toolbar.append(buttons, output, expand);
  heading?.after(toolbar);
  root.hidden = true;
  root.setAttribute("aria-hidden", "true");

  // --- Device sizes ---
  let width = 0,
    timer,
    contentHeight = 860;
  const previewToken = crypto.randomUUID();
  window.addEventListener("message", (event) => {
    if (
      event.source !== frame.contentWindow ||
      event.data?.token !== previewToken ||
      event.data?.type !== "advantage:preview-size"
    )
      return;
    const height = event.data.height;
    if (!Number.isFinite(height) || height < 1 || height > 100000) return;
    contentHeight = Math.ceil(height);
    scale();
  });
  const modes = [
    { label: "Fit", value: 0 },
    { label: "Desktop", value: 1024 },
    { label: "Tablet", value: 768 },
    { label: "Mobile", value: 375 },
  ];
  const scale = () => {
    stage.dataset.device =
      width === 375 ? "mobile" : width === 768 ? "tablet" : "desktop";
    const available = Math.max(120, stage.clientWidth - 24);
    const requested = width || available;
    const ratio = Math.min(1, available / requested);
    const height = expanded
      ? contentHeight
      : Math.min(860, Math.max(240, contentHeight));
    frame.style.width = `${requested}px`;
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${ratio})`;
    holder.style.width = `${requested * ratio}px`;
    holder.style.height = `${height * ratio}px`;
    output.textContent = `${Math.round(requested)} px`;
    buttons
      .querySelectorAll("button")
      .forEach((button, index) =>
        button.setAttribute(
          "aria-pressed",
          String(modes[index].value === width),
        ),
      );
  };
  for (const mode of modes) {
    const button = element("button", "preview-device", mode.label);
    button.type = "button";
    button.addEventListener("click", () => {
      width = mode.value;
      scale();
      stage.scrollTo({ top: 0, behavior: "instant" });
    });
    buttons.append(button);
  }

  // --- Rendering the preview ---
  // Inline trusted local CSS: opaque frames must not depend on same-origin stylesheet access.
  const stylesReady = Promise.all(
    ["base/tokens", "base/reset", "base/base", "shared/editor"].map(
      async (name) => {
        const response = await fetch(
          new URL(`../../styles/${name}.css`, import.meta.url),
        );
        if (!response.ok)
          throw new Error(
            "Preview styles could not be loaded. Reload the editor to try again.",
          );
        return response.text();
      },
    ),
  ).then((styles) => styles.join("\n"));
  let revision = 0;
  const render = async () => {
    const current = ++revision;
    let css;
    try {
      css = await stylesReady;
    } catch (error) {
      if (current === revision) notify(error.message, { error: true });
      return;
    }
    if (current !== revision) return;
    const clone = root.cloneNode(true);
    clone.hidden = false;
    clone.removeAttribute("aria-hidden");
    [clone, ...clone.querySelectorAll(".fade-section")].forEach((node) => {
      node.classList.remove("fade-section");
      node.style.transform = "";
      node.style.opacity = "1";
    });
    clone
      .querySelectorAll("button")
      .forEach((button) => (button.tabIndex = -1));
    // Only the app's measurement script may execute. Remove active content from the visual clone.
    clone
      .querySelectorAll("script,iframe,object,embed,base,link,meta,svg,math")
      .forEach((node) => node.remove());
    for (const node of [clone, ...clone.querySelectorAll("*")]) {
      for (const attribute of [...node.attributes]) {
        if (
          /^on/i.test(attribute.name) ||
          ["srcdoc", "formaction", "action", "href", "target"].includes(
            attribute.name,
          )
        )
          node.removeAttribute(attribute.name);
      }
    }
    const nonce = crypto.randomUUID().replaceAll("-", "");
    const base = new URL("./", location.href).href;
    const measure = `const send=()=>parent.postMessage({type:'advantage:preview-size',token:${JSON.stringify(previewToken)},height:document.body.scrollHeight+32},'*');new ResizeObserver(send).observe(document.body);addEventListener('load',send);send();`;
    frame.srcdoc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline' ${location.origin}; img-src data: https: http:; font-src ${location.origin}; connect-src 'none'; form-action 'none'; base-uri ${location.origin}"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${base}"><style>${css}</style><style>html,body{margin:0;min-height:0;background:#fff;color:#172033}body{padding:16px;display:flow-root;overflow-wrap:anywhere;font:16px/1.6 system-ui,sans-serif;overflow-x:hidden}.landing-preview,.newsletter-preview,.banner-preview{margin:0 auto;max-width:100%;box-shadow:none}.fade-section{opacity:1;transform:none}h1,h2,h3{font-family:system-ui,sans-serif;text-shadow:none}button{pointer-events:none}.landing-preview__services,.landing-preview__testimonials{grid-template-columns:repeat(3,minmax(0,1fr))}@media(max-width:600px){.landing-preview__services,.landing-preview__testimonials{grid-template-columns:1fr}.landing-preview__hero{padding:28px 16px}.landing-preview__hero h2{font-size:30px}}[hidden]{display:none!important}</style></head><body>${clone.outerHTML}<script nonce="${nonce}">${measure}</script></body></html>`;
    scale();
  };
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(render, 140);
  }).observe(root, {
    subtree: true,
    attributes: true,
    childList: true,
    characterData: true,
  });
  render();
  previewCard.append(stage, note, link);
  new ResizeObserver(scale).observe(stage);
}
