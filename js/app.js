const ed = document.getElementById('ed'),
  mo = document.getElementById('mo'),
  emp = document.getElementById('emp'),
  pv = document.getElementById('pv');
const cc = document.getElementById('cc'),
  wc = document.getElementById('wc'),
  lc = document.getElementById('lc');

// aiDot — показывать фиолетовую точку («шишку») на значке ИИ (по умолчанию скрыта)
// autoSave — автосохранение при наборе (выключено — только кнопкой «Сохранить» и Ctrl+S)
const SETTINGS_DEFAULTS = { htmlRendering: false, aiDot: false, autoSave: true };
let appSettings = { ...SETTINGS_DEFAULTS };

// Несколько окон (см. раздел «Несколько окон»): документ в этом окне только для просмотра,
// текст документа в том виде, в каком он сохранён, канал связи с другими окнами
let docReadOnly = false;
let _savedContent = '';
const _bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel('zmd-docs') : null;
const _hasLocks = !!(navigator.locks && typeof navigator.locks.request === 'function');

const FONT_DEFAULTS = {
  h1: 34,
  h2: 21,
  h3: 16,
  body: 13,
  latex: 13,
  mmd: 13,
  code: 12
};
let fontSizes = { ...FONT_DEFAULTS };

let currentLang = 'en';

marked.setOptions({ gfm: true, breaks: true });
// Экранирование HTML-тегов, чтобы пользовательский ввод не исполнялся как разметка
function escapeHtmlTags(str) {
  return (
    str
      .replace(/<(\/?[a-zA-Z][^>]*)>/g, '&lt;$1&gt;')
      // Тег без «>» или оказавшийся внутри другого: marked пропустил бы «<div …» как HTML-блок,
      // и «>» из следующей разметки закрыл бы этот тег вместе с его атрибутами
      .replace(/<(?=\/?[a-zA-Z][a-zA-Z0-9-]*(?:[\s/>]|$))/g, '&lt;')
  );
}
// Favicon (assets/favicon.svg) для автономных HTML: встроен как data URI
const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="1" y="1" width="62" height="62" rx="14" fill="#FFFFFF" stroke="#E3E6EA" stroke-width="2"/><g transform="translate(12 12) scale(1.905)"><circle cx="4.5" cy="4.5" r="4.5" fill="#4285F4"/><circle cx="16.5" cy="4.5" r="4.5" fill="#EA4335"/><circle cx="4.5" cy="16.5" r="4.5" fill="#FBBC04"/><circle cx="16.5" cy="16.5" r="4.5" fill="#34A853"/></g></svg>';
const FAVICON_HREF = 'data:image/svg+xml,' + encodeURIComponent(FAVICON_SVG);

// Сборка полного HTML-документа для экспорта/печати: включает лицензии, шрифты и стили превью.
// opts.copyButtons === false — без кнопок копирования кода (для PDF и печати)
// Комментарий о лицензиях в начале экспортируемого HTML. В нём перечислено только то, что загружает
// сам экспортированный файл (а не весь редактор), и сказано, что содержимое принадлежит автору документа
function _exportLicenseHeader(hasEmoji, hasTikz) {
  // Компоненты по лицензиям (по алфавиту), внутри — по названию; эмодзи и TikZ — только если они есть в документе
  const parts = [
    `<!--
  Created with Złoty MD — https://github.com/Rafych/ZlotyMD
  The content of this document belongs to its author. The page code and styles come from Złoty MD:
  © 2026 Rafych (https://github.com/Rafych) and Hiromichi (https://github.com/hiromichipixel),
  MIT License — https://github.com/Rafych/ZlotyMD/blob/main/LICENSE

  This page loads the following third-party components at runtime from a CDN (none of their files
  are copied into this file), sorted by license and then by name:
`
  ];
  if (hasEmoji) {
    parts.push(`
  ── Creative Commons Attribution 4.0 International ──

  Twemoji graphics v17.0.3 — emoji images
    Copyright (c) Twitter, Inc and other contributors; Copyright (c) jdecked/twemoji contributors
    CC BY 4.0 — https://github.com/jdecked/twemoji/blob/main/LICENSE-GRAPHICS
`);
  }
  if (hasTikz) {
    parts.push(`
  ── GNU General Public License v3.0 or later ──

  TikZJax (@drgrice1/tikzjax) v1.0.0-beta24 — fonts of the TikZ figures
    Copyright (c) Jim Fowler, Glenn Rice and contributors
    GPL-3.0-or-later — https://github.com/drgrice1/tikzjax
    The TeX fonts (Computer Modern, BaKoMa) are distributed under their own licenses.
`);
  }
  parts.push(`
  ── MIT License ──

  KaTeX v0.16.9 — formula styles
    Copyright (c) 2013-2020 Khan Academy and other contributors
    MIT License — https://github.com/KaTeX/KaTeX/blob/main/LICENSE

  Mermaid v10.6.1 — diagrams
    Copyright (c) 2014 - 2022 Knut Sveidqvist
    MIT License — https://github.com/mermaid-js/mermaid/blob/develop/LICENSE
    The distributed bundle includes dependencies (e.g. d3, dagre-d3-es, DOMPurify, dayjs, khroma)
    under their own permissive licenses (MIT / ISC / BSD-3-Clause / Apache-2.0 / MPL-2.0).

  ── SIL Open Font License 1.1 ──

  Google Sans
    Copyright 2025 The Google Sans Project Authors (https://github.com/googlefonts/googlesans)
    SIL Open Font License 1.1 — https://github.com/google/fonts/blob/main/ofl/googlesans/OFL.txt

  JetBrains Mono
    Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)
    SIL Open Font License 1.1 — https://github.com/JetBrains/JetBrainsMono/blob/master/OFL.txt

  KaTeX fonts (based on the MathJax TeX fonts) v0.16.9
    Copyright (c) 2009-2010, Design Science, Inc. (www.mathjax.org); Copyright (c) 2014-2018 Khan Academy
    (www.khanacademy.org), with Reserved Font Names KaTeX_AMS, KaTeX_Caligraphic, KaTeX_Fraktur, KaTeX_Main,
    KaTeX_Math, KaTeX_SansSerif, KaTeX_Script, KaTeX_Size1-4, KaTeX_Typewriter
    SIL Open Font License 1.1 — https://openfontlicense.org/open-font-license-official-text/

  Noto Sans JP / KR — fallback fonts for Japanese and Korean text
    Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'
    SIL Open Font License 1.1 — https://openfontlicense.org/open-font-license-official-text/

  The text was converted from Markdown with marked (MIT License, Copyright (c) 2018+, MarkedJS;
  Copyright (c) 2011-2018, Christopher Jeffrey) and code was highlighted with highlight.js
  (BSD 3-Clause License, Copyright (c) 2006, Ivan Sagalaev) in the editor.

  Content delivery / font services (no code included): cdnjs (Cloudflare), jsDelivr, Google Fonts.
-->`);
  return parts.join('');
}

function buildPreviewHTML(title, opts) {
  title = title || 'Złoty MD Preview';
  const withCopy = !opts || opts.copyButtons !== false;
  const PREVIEW_CSS = `
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
    :root{
      --gb:#4285F4;--gr:#EA4335;--gy:#FBBC04;--gg:#34A853;
      --gbt:#E8F0FE;--grt:#FCE8E6;--gyt:#FEF7E0;--ggt:#E6F4EA;
      --bg:#fff;--surf:#F8F9FA;--bord:#DADCE0;
      --txt:#202124;--mut:#5F6368;--sub:#9AA0A6;
      --s3:3px;--s5:5px;--s8:8px;--s13:13px;--s21:21px;--s34:34px;--s55:55px;
      --r5:5px;--r8:8px;--r13:13px;--r21:21px;--r34:34px;
      --f13:13px;--f21:21px;--f34:34px;
      --font:'Google Sans','Noto Sans JP','Noto Sans KR',sans-serif;
      --mono:'JetBrains Mono',monospace;
      --e1:0 1px 3px rgba(31,31,31,.09),0 2px 8px rgba(31,31,31,.056);
      --fz-h1:${fontSizes.h1}px;
      --fz-h2:${fontSizes.h2}px;
      --fz-h3:${fontSizes.h3}px;
      --fz-body:${fontSizes.body}px;
      --fz-latex:${fontSizes.latex}px;
      --fz-mmd:${fontSizes.mmd}px;
      --fz-code:${fontSizes.code}px;
    }
    body{font-family:var(--font);background:var(--bg);color:var(--txt);padding:34px;max-width:860px;margin:0 auto;line-height:1.85}
    .md h1{font-size:var(--fz-h1,var(--f34));font-weight:800;margin-top:var(--s34);margin-bottom:var(--s13);position:relative;padding-bottom:${Math.round(fontSizes.h1 * 0.24)}px}
    .md h1::after{content:'';position:absolute;bottom:0;left:0;width:${Math.round(fontSizes.h1 * 1.6)}px;height:${Math.max(2, Math.round(fontSizes.h1 * 0.09))}px;background:linear-gradient(90deg,var(--gb),var(--gg));border-radius:99px}
    .md h2{font-size:var(--fz-h2,var(--f21));font-weight:700;margin-top:var(--s34);margin-bottom:var(--s8);display:flex;align-items:center;gap:var(--s8)}
    .md h2::before{content:'';display:block;width:${Math.max(3, Math.round(fontSizes.h2 * 0.22))}px;height:${Math.round(fontSizes.h2 * 0.9)}px;background:var(--gr);border-radius:99px;flex-shrink:0}
    .md h3{font-size:var(--fz-h3,16px);font-weight:700;margin-top:var(--s21);margin-bottom:var(--s5)}
    .md p{font-size:var(--fz-body,var(--f13));line-height:1.85;margin-bottom:var(--s13)}
    .md .katex{font-size:var(--fz-latex,1.08em)!important}
    .md .mermaid svg text,.md .mermaid svg .label{font-size:var(--fz-mmd,inherit)!important}
    .md code{font-family:var(--mono);font-size:var(--fz-code,12px);background:var(--gbt);color:var(--gb);border-radius:var(--r5);padding:2px var(--s5)}
    .md pre code{font-size:var(--fz-code,12.5px)!important}
    .md a {color: var(--gb);text-decoration: none;border-bottom: 1.5px solid var(--gbt);}
    .md a:visited{color:var(--gb)}
    .md a:hover{border-bottom-color:var(--gb)}
    .md ul,.md ol{padding-left:var(--s21);margin-bottom:var(--s13)}
    .md li{font-size:var(--f13);line-height:1.85;margin-bottom:var(--s5)}
    .md ul li::marker{color:var(--gb);font-weight:700}
    .md ol li::marker{color:var(--gr);font-weight:700}
    .md code{font-family:var(--mono);font-size:12px;background:var(--gbt);color:var(--gb);border-radius:var(--r5);padding:2px var(--s5)}
    .md pre{background:#202124;color:#E8EAED;border-radius:var(--r13);margin-bottom:var(--s21);border-top:3px solid var(--gb);overflow:hidden;position:relative;padding:0}
    .pre-header{display:flex;align-items:center;gap:8px;padding:5px 8px;background:#2a2d31;border-bottom:1px solid rgba(255,255,255,.07);position:relative;flex-shrink:0;min-height:34px}
    .pre-header::after{content:'';position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,var(--gr) 0 33.3%,var(--gy) 33.3% 66.6%,var(--gg) 66.6%);opacity:.7}
    .pre-body{overflow-x:auto;padding:var(--s21)}
    .pre-body--diff{padding:var(--s13) 0}
    .pre-body::-webkit-scrollbar{height:5px}
    .pre-body::-webkit-scrollbar-thumb{background:rgba(255,255,255,.15);border-radius:99px}
    .pre-body::-webkit-scrollbar-track{background:transparent}
    @supports not selector(::-webkit-scrollbar){.pre-body{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.15) transparent}}
    .lang-badge{padding:2px 8px;border-radius:5px;font-family:var(--mono);font-size:10px;font-weight:600;letter-spacing:.06em;background:rgba(255,255,255,.1);color:#9AA0A6;line-height:1.6;pointer-events:none;-webkit-user-select:none;user-select:none;flex-shrink:0}
    .md pre code{background:transparent;color:inherit;padding:0;font-size:12.5px;white-space:pre}
    .md pre .hljs-keyword,.md pre .hljs-selector-tag,.md pre .hljs-doctag,.md pre .hljs-template-tag,.md pre .hljs-meta .hljs-keyword{color:#8ab4f8}
    .md pre .hljs-built_in,.md pre .hljs-type,.md pre .hljs-title.class_,.md pre .hljs-title.class_.inherited__,.md pre .hljs-variable.language_{color:#78d9ec}
    .md pre .hljs-string,.md pre .hljs-char.escape_,.md pre .hljs-addition,.md pre .hljs-meta .hljs-string{color:#81c995}
    .md pre .hljs-number,.md pre .hljs-literal,.md pre .hljs-symbol,.md pre .hljs-bullet,.md pre .hljs-variable.constant_{color:#fdd663}
    .md pre .hljs-title,.md pre .hljs-title.function_,.md pre .hljs-section{color:#c58af9}
    .md pre .hljs-attr,.md pre .hljs-attribute,.md pre .hljs-property,.md pre .hljs-selector-attr,.md pre .hljs-selector-class,.md pre .hljs-selector-id,.md pre .hljs-selector-pseudo{color:#fcad70}
    .md pre .hljs-tag,.md pre .hljs-name,.md pre .hljs-meta,.md pre .hljs-regexp,.md pre .hljs-deletion,.md pre .hljs-link{color:#f28b82}
    .md pre .hljs-comment,.md pre .hljs-quote{color:#9aa0a6;font-style:italic}
    .md pre .hljs-emphasis{font-style:italic}
    .md pre .hljs-strong{font-weight:700}
    .diff-wrap{display:block;min-width:max-content}
    .diff-add,.diff-del,.diff-meta,.diff-ctx{display:block;padding:0 var(--s21) 0 calc(var(--s8)*4 + 13px);position:relative;line-height:1.6;min-height:1.6em;white-space:pre;min-width:100%;box-sizing:border-box}
    .diff-add::before,.diff-del::before,.diff-meta::before,.diff-ctx::before{content:attr(data-mark);position:absolute;left:8px;width:13px;text-align:center;font-weight:700;font-size:11px;line-height:1.6;-webkit-user-select:none;user-select:none;pointer-events:none;opacity:.9}
    .diff-add{background:rgba(52,168,83,.13);color:#B4EFCA;border-left:3px solid #34A853}
    .diff-add::before{color:#34A853}
    .diff-del{background:rgba(234,67,53,.13);color:#FFADA6;border-left:3px solid #EA4335}
    .diff-del::before{color:#EA4335}
    .diff-meta{background:rgba(66,133,244,.1);color:#8AB4F8;border-left:3px solid #4285F4;font-style:italic;opacity:.85}
    .diff-meta::before{color:#4285F4}
    .diff-ctx{color:#9AA0A6;border-left:3px solid transparent}
    .diff-ctx::before{color:#5F6368;opacity:.6}
    /* Карточка диаграммы — как в превью редактора, но без значка типа и сетки точек (в файле они лишние).
       Полоса сверху — четыре цвета в пропорциях √5 */
    .md .mermaid-wrap{position:relative;background:var(--bg);border:1px solid var(--bord);border-radius:var(--r13);padding:var(--s34) var(--s21) var(--s21);margin-bottom:var(--s21);overflow-x:auto;overflow-y:hidden;text-align:center;box-shadow:var(--e1)}
    .md .mermaid-wrap::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,var(--gb) 0 44.72%,var(--gr) 44.72% 72.36%,var(--gy) 72.36% 89.44%,var(--gg) 89.44%)}
    .md .mermaid-wrap:has(> .mermaid-error){background:none;border:none;padding:0;box-shadow:none;overflow:visible}
    .md .mermaid-wrap:has(> .mermaid-error)::before{display:none}
    .md .tikz-wrap{text-align:center;margin-bottom:var(--s21);overflow-x:auto}
    .md .mermaid{display:block;min-width:80px;max-width:100%}
    .md .mermaid svg{display:block;max-width:100%;height:auto;overflow:hidden;margin:0 auto;font-family:var(--font) !important}
    .md .mermaid svg text,.md .mermaid svg .label{font-family:var(--font) !important}
    .md .mermaid svg .edgePath .path{stroke-width:1.5px}
    .md .mermaid svg g.node>rect.label-container{rx:8px;ry:8px}
    .md .tikz-wrap svg{display:inline-block;max-width:100%;height:auto}
    /* Карточка ошибки (Mermaid, TikZ): красная черта слева, заголовок и сообщение парсера */
    .md .mermaid-error{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:var(--s5) var(--s8);padding:var(--s13) var(--s21);border:1px solid #F6C9C4;border-left:3px solid var(--gr);border-radius:var(--r13);background:linear-gradient(135deg,#FDF0EF 0%,#fff 61.8%);color:#B3261E;font-family:var(--font);font-size:13px;font-weight:600;line-height:1.5;text-align:left;white-space:pre-wrap}
    .md .mermaid-error .zerr-detail{grid-column:2;margin-top:var(--s3);padding:var(--s8) var(--s13);border:1px solid #F6C9C4;border-radius:var(--r8);background:rgba(255,255,255,.75);color:var(--mut);font-family:var(--mono);font-size:11.5px;font-weight:400;line-height:1.6;font-variant-ligatures:none;white-space:pre-wrap;overflow-wrap:anywhere}
    .md .mermaid-error svg.zi{display:block;width:16px;height:16px;max-width:none;margin:2px 0 0;color:var(--gr);flex-shrink:0}
    .md blockquote{border-left:3px solid var(--gy);background:var(--gyt);padding:var(--s13) var(--s21);border-radius:0 var(--r8) var(--r8) 0;margin-bottom:var(--s13);color:var(--mut);font-style:italic}
    .md table{width:100%;border-collapse:collapse;margin-bottom:var(--s21);font-size:var(--f13);background:#fff}
    .md th{background:var(--gbt);color:var(--gb);padding:var(--s8) var(--s13);font-weight:700;text-align:left}
    .md th:first-child{border-radius:var(--r8) 0 0 0}
    .md th:last-child{border-radius:0 var(--r8) 0 0}
    .md td{padding:var(--s8) var(--s13);border-bottom:1px solid var(--bord);background:#fff}
    .md tr:last-child td{border-bottom:none}
    .md tr:hover td{background:var(--surf)}
    .ztbl{width:100%;border-collapse:separate;border-spacing:0;margin-bottom:var(--s21);font-size:var(--f13);overflow:hidden;border-radius:var(--r8)}
    .ztbl thead tr th{background:var(--gbt);color:var(--gb);padding:var(--s8) var(--s13);font-weight:700;text-align:left;border-bottom:2px solid var(--gb)}
    .ztbl tbody tr td{padding:var(--s8) var(--s13);border-bottom:1px solid var(--bord)}
    .ztbl tbody tr:last-child td{border-bottom:none}
    .ztbl.stripe tbody tr:nth-child(even) td{background:var(--surf)}
    .ztbl.border td,.ztbl.border th{border:1px solid var(--bord)}
    .ztbl tbody tr:hover td{background:rgba(66,133,244,.05)}
    .ztbl td.bg-b,.ztbl th.bg-b{background:var(--gbt)!important;color:var(--gb)!important}
    .ztbl td.bg-r,.ztbl th.bg-r{background:var(--grt)!important;color:var(--gr)!important}
    .ztbl td.bg-y,.ztbl th.bg-y{background:var(--gyt)!important;color:#7A4F00!important}
    .ztbl td.bg-g,.ztbl th.bg-g{background:var(--ggt)!important;color:var(--gg)!important}
    .ztbl td.al,.ztbl th.al{text-align:left}
    .ztbl td.ac,.ztbl th.ac{text-align:center}
    .ztbl td.ar,.ztbl th.ar{text-align:right}
    .ztbl td.fw,.ztbl th.fw{font-weight:700}
    .md hr{border:none;height:1.5px;background:var(--bord);margin:var(--s34) 0}
    .md strong{font-weight:700}
    .md img{max-width:100%;border-radius:var(--r13)}
    img.emoji{display:inline-block;width:1em;height:1em;margin:0 .05em 0 .1em;vertical-align:-.1em}
    .md img.emoji{max-width:none;border-radius:0}
    .md input[type=checkbox]{accent-color:var(--gg)}
    .md .katex-display{overflow-x:auto;overflow-y:hidden;padding:var(--s13) 0;margin:var(--s13) 0}
    .md .katex{font-size:1.08em}
    .md .katex-display>.katex{
      background:var(--gbt);
      border:1px solid #D2E3FC;border-left:3px solid var(--gb);
      border-radius:var(--r13);padding:var(--s21) var(--s34);display:block;overflow-x:auto;
      box-shadow:var(--e1)
    }
    /* Ошибка в формуле: плашка с волнистым подчёркиванием; в блочной формуле — карточка с сообщением KaTeX */
    .md .katex-error{color:#B3261E!important;background:var(--grt);border-radius:var(--r5);padding:1px var(--s5);font-family:var(--mono);font-size:.88em;text-decoration:underline wavy rgba(234,67,53,.55);text-decoration-skip-ink:none;text-underline-offset:3px}
    .md div[data-tex]>.katex-error{display:block;margin:var(--s13) 0;padding:var(--s13) var(--s21);border:1px solid #F6C9C4;border-left:3px solid var(--gr);border-radius:var(--r13);background:linear-gradient(135deg,#FDF0EF 0%,#fff 61.8%);text-decoration:none;white-space:pre-wrap;overflow-wrap:anywhere}
    .md div[data-tex]>.katex-error::after{content:attr(title);display:block;margin-top:var(--s5);font-family:var(--font);font-size:12px;line-height:1.5;color:var(--mut)}
    .md .katex:not(.katex-display .katex){padding:1px 4px}
  `;

  const clone = mo.cloneNode(true);
  _rdPrepareExport(clone);
  // Ручные разрывы страниц (\newpage) — только для PDF: в HTML и превью в новом окне страниц нет
  if (!opts || !opts.pageBreaks) clone.querySelectorAll('.zmd-pagebreak').forEach(n => n.remove());
  if (withCopy) {
    // Кнопки копирования остаются; подписи на текущем языке передаются через data-атрибуты
    clone.querySelectorAll('.cpbtn').forEach(b => {
      b.setAttribute('type', 'button');
      b.dataset.copy = LANGS[currentLang]?.codeCopy || 'Copy';
      b.dataset.copied = LANGS[currentLang]?.codeCopied || 'Copied';
      // Исходное состояние кнопки (даже если в редакторе только что нажали «Копировать»)
      b.classList.remove('ok');
      b.innerHTML = COPY_SVG + _escText(b.dataset.copy);
    });
  } else {
    clone.querySelectorAll('.cpbtn').forEach(b => b.remove());
  }
  // Стили кнопки копирования — как в редакторе; при печати кнопка скрыта
  const COPY_CSS = withCopy
    ? `
    .cpbtn{margin-left:auto;flex-shrink:0;display:flex;align-items:center;gap:var(--s5);padding:var(--s5) var(--s8);border-radius:var(--r8);border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.08);color:#9aa0a6;font-family:var(--font);font-size:11px;font-weight:600;cursor:pointer;opacity:0;transition:opacity .15s,background .15s,color .15s,transform .12s;line-height:1;white-space:nowrap}
    .cpbtn svg{width:13px;height:13px;flex-shrink:0}
    .md pre:hover .cpbtn,.cpbtn:focus-visible{opacity:1}
    .cpbtn:hover{background:rgba(255,255,255,.16);color:#fff}
    .cpbtn:active{transform:scale(.93)}
    .cpbtn.ok{background:rgba(52,168,83,.25);color:#34a853;border-color:rgba(52,168,83,.4)}
    @media print{.cpbtn{display:none!important}}
  `
    : '';
  // Обработчик кнопок копирования в сохранённом документе (с запасным вариантом без Clipboard API)
  const COPY_JS = withCopy
    ? `<script>
(function(){
  var COPY=${JSON.stringify(COPY_SVG)},CHECK=${JSON.stringify(CHECK_SVG)};
  function copyText(text,done){
    if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(done,function(){legacy(text,done);});}
    else legacy(text,done);
  }
  function legacy(text,done){
    var ta=document.createElement('textarea');
    ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta);ta.select();
    try{if(document.execCommand('copy'))done();}catch(e){}
    document.body.removeChild(ta);
  }
  document.querySelectorAll('.cpbtn').forEach(function(btn){
    btn.addEventListener('click',function(){
      var pre=btn.closest('pre'),code=pre&&pre.querySelector('code');
      var text=code?code.innerText:(pre?pre.innerText:'');
      copyText(text,function(){
        btn.innerHTML=CHECK+(btn.dataset.copied||'Copied');
        btn.classList.add('ok');
        setTimeout(function(){btn.innerHTML=COPY+(btn.dataset.copy||'Copy');btn.classList.remove('ok');},2000);
      });
    });
  });
})();
<\/script>
`
    : '';
  // TikZ уже нарисован в SVG; незаконченные компиляции в экспорт не попадают
  clone.querySelectorAll('script[type="text/tikz"]').forEach(n => n.remove());
  const tikzFonts = clone.querySelector('.tikz-wrap')
    ? `<link rel="stylesheet" href="${TIKZJAX_BASE}/fonts.css">\n`
    : '';
  clone.querySelectorAll('.mermaid').forEach(node => {
    // Диаграмма с ошибкой: в экспорт идёт только сообщение об ошибке из превью
    if (node.closest('.mermaid-wrap')?.querySelector('.mermaid-error')) {
      node.remove();
      return;
    }
    const src = node.getAttribute('data-src') || node.dataset.src;
    if (src) {
      // Исходник как текст (как в превью): «<» в подписях не должен превращаться в HTML-теги
      node.textContent = src;
      node.removeAttribute('data-processed');
    }
  });
  const bodyInner = clone.outerHTML;
  return `<!DOCTYPE html>
${_exportLicenseHeader(!!clone.querySelector('img.emoji'), !!tikzFonts)}
<html lang="${currentLang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
<link rel="icon" type="image/svg+xml" href="${FAVICON_HREF}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans:ital,opsz,wght@0,17..18,400..700;1,17..18,400..700&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400..700&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400..700&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css">
${tikzFonts}<style>${PREVIEW_CSS}${RD_CSS}${COPY_CSS}</style>
</head>
<body>
${bodyInner}
<script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js"><\/script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.6.1/mermaid.min.js"><\/script>
<script>
if(typeof mermaid!=='undefined'){
  mermaid.initialize(${JSON.stringify(MERMAID_CONFIG).replace(/</g, '\\u003c')});
  ${_mmdFitViewBox.toString()}
  (async function(){
    // Подписи диаграмм измеряются шрифтом страницы: ждём его загрузки, иначе размеры зависят от того,
    // успел ли шрифт загрузиться (и печать, и PDF получают одинаковую раскладку)
    if(document.fonts&&document.fonts.ready){try{await document.fonts.ready;}catch(e){}}
    var nodes=Array.from(document.querySelectorAll('.mermaid'));
    var lastMs=0;
    for(var idx=0;idx<nodes.length;idx++){
      var node=nodes[idx];
      node.id='mmd-'+Date.now()+'-'+idx+'-'+Math.random().toString(36).slice(2,7);
      try{
        // id SVG у Mermaid — Date.now(): каждая диаграмма рисуется в свою миллисекунду
        while(Date.now()<=lastMs){await new Promise(function(r){setTimeout(r,1);});}
        lastMs=Date.now();
        // Синтаксис проверяем заранее: при ошибке mermaid.run рисует свою «бомбу»
        await mermaid.parse(node.textContent);
        await mermaid.run({nodes:[node]});
        node.querySelectorAll('svg').forEach(function(svg){
          _mmdFitViewBox(svg);
          var vb=svg.getAttribute('viewBox');
          if(!vb)return;
          var parts=vb.trim().split(/\s+/);
          var vw=parseFloat(parts[2]),vh=parseFloat(parts[3]);
          if(vw>0&&vh>0&&!parseFloat(svg.getAttribute('height')||'0')){
            svg.setAttribute('height',vh);
            if(!parseFloat(svg.getAttribute('width')||'0'))svg.setAttribute('width',vw);
          }
        });
      }catch(e){
        node.innerHTML='';
        var errDiv=document.createElement('div');
        errDiv.className='mermaid-error';
        errDiv.textContent=${JSON.stringify(tr('mermaidSyntaxError')).replace(/</g, '\\u003c')}+(e&&e.message?'\\n\\n'+e.message:'');
        node.parentNode.appendChild(errDiv);
      }
    }
  })();
}
<\/script>
<script>
(function(){
  function fallback(img){if(img.parentNode)img.parentNode.replaceChild(document.createTextNode(img.alt),img);}
  document.querySelectorAll('img.emoji').forEach(function(img){
    if(img.complete){if(!img.naturalWidth)fallback(img);}
    else img.addEventListener('error',function(){fallback(img);});
  });
})();
<\/script>
${COPY_JS}</body>
</html>`;
}

// Открывает предпросмотр в новом окне браузера (для печати/просмотра)
function openPreviewWindow() {
  // Пустой документ показывать нечего — сообщаем об этом в модальном окне (как при скачивании)
  if (!ed.value.trim()) {
    showErrorModal(tr('pvEmptyMsg'), tr('pvEmptyTitle'));
    return;
  }
  const html = buildPreviewHTML();
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const win = window.open(url, '_blank');
  if (!win) { URL.revokeObjectURL(url); return; }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

let dlSelected = new Set();
const DL_OPT_IDS = { html: 'dlOptHtml', pdf: 'dlOptPdf', docx: 'dlOptDocx', txt: 'dlOptTxt', zmd: 'dlOptZmd', md: 'dlOptMd' };

// Открывает модальное окно выбора форматов для скачивания (HTML/PDF/DOCX/TXT/ZMD/MD)
function openDownloadMenu() {
  // Пустой документ скачивать нечего — сообщаем об этом в модальном окне
  if (!ed.value.trim()) {
    showErrorModal(tr('dlEmptyMsg'), tr('dlEmptyTitle'));
    return;
  }
  const overlay = document.getElementById('dlOverlay');
  const modal = document.getElementById('dlModal');
  dlSelected.clear();
  document.querySelectorAll('#dlModal .dl-opt').forEach(el => el.classList.remove('selected'));
  _updateDlConfirmState();
  overlay.classList.add('open');
  modal.classList.add('open');
  _syncDownloadMenuI18n();
}
function closeDownloadMenu() {
  document.getElementById('dlOverlay').classList.remove('open');
  document.getElementById('dlModal').classList.remove('open');
}
function _syncDownloadMenuI18n() {
  const t = LANGS[currentLang] || LANGS['en'];
  const els = document.querySelectorAll('#dlModal [data-i18n]');
  els.forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (t[key]) el.textContent = t[key];
  });
}
function toggleDlOpt(key) {
  const btn = document.getElementById(DL_OPT_IDS[key]);
  if (!btn) return;
  if (dlSelected.has(key)) {
    dlSelected.delete(key);
    btn.classList.remove('selected');
  } else {
    dlSelected.add(key);
    btn.classList.add('selected');
  }
  _updateDlConfirmState();
}
function _updateDlConfirmState() {
  const btn = document.getElementById('dlConfirmBtn');
  if (btn) btn.disabled = dlSelected.size === 0;
}
// Выполняет скачивание нескольких выбранных форматов с небольшой задержкой между ними
function executeDlDownload() {
  if (dlSelected.size === 0) return;
  const queue = ['html', 'md', 'zmd', 'txt', 'docx', 'pdf'].filter(k => dlSelected.has(k));
  closeDownloadMenu();
  queue.forEach((key, i) => {
    setTimeout(() => {
      if (key === 'html') downloadHTML();
      else if (key === 'md') downloadMD();
      else if (key === 'zmd') downloadZMD();
      else if (key === 'txt') ZmdExport.downloadTXT();
      else if (key === 'docx') ZmdExport.downloadDOCX();
      else if (key === 'pdf') executePdfDownload();
    }, i * 400);
  });
}

const ZMD_FM_OPEN = '<!--zmd:meta';
const ZMD_FM_CLOSE = 'zmd:meta-->';

// Формирует служебные метаданные документа (имя и размеры шрифтов) в виде HTML-комментария
function buildZmdMeta() {
  return {
    name: getDocTitle(),
    fontSizes: { ...fontSizes }
  };
}

// Текст документа в формате .zmd (метаданные + Markdown)
function buildZmdText() {
  return `${ZMD_FM_OPEN}\n${JSON.stringify(buildZmdMeta(), null, 2)}\n${ZMD_FM_CLOSE}\n\n${ed.value}`;
}

// Исходник документа, встраиваемый в экспортированные DOCX и PDF: .zmd, сжатый gzip, в base64.
// При открытии такого файла документ восстанавливается в точности (а не преобразуется обратно)
const ZMD_SOURCE_NS = 'urn:zlotymd:source';
function _bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
async function encodeZmdSource(text) {
  const bytes = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'function') {
    try {
      const gz = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
      return 'zmd-gz:' + _bytesToBase64(gz);
    } catch (e) {}
  }
  return 'zmd-b64:' + _bytesToBase64(bytes);
}
async function decodeZmdSource(str) {
  const m = /^(zmd-gz|zmd-b64):([A-Za-z0-9+/=\s]+)$/.exec((str || '').trim());
  if (!m) return null;
  const bin = atob(m[2].replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (m[1] === 'zmd-b64') return new TextDecoder().decode(bytes);
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new TextDecoder().decode(out);
}

// Сохраняет документ в формате .zmd (собственный формат с метаданными)
function downloadZMD() {
  if (!ed.value.trim()) return;
  const title = getDocTitle();
  return downloadTextFile(buildZmdText(), title.replace(/[\\/:*?"<>|]/g, '_') + '.zmd', 'text/markdown');
}

// Сохраняет документ в стандартном формате .md (без спецразметки Złoty MD)
function downloadMD() {
  if (!ed.value.trim()) return;
  const title = getDocTitle();
  return downloadTextFile(toStandardMarkdown(ed.value), title.replace(/[\\/:*?"<>|]/g, '_') + '.md', 'text/markdown');
}

// Убирает нестандартные атрибуты размера у изображений при экспорте в обычный Markdown
function _mdConvertImageAttrs(v) {
  return v.replace(/!\[([^\]]*)\]\(([^)]+)\)\{([^}]+)\}/g, (_, alt, src) => `![${alt}](${src})`);
}

// Преобразует расширенные таблицы Złoty MD в обычные GFM-таблицы
function _mdConvertCustomTables(v) {
  return v.replace(/^[ \t]*:::table([^\n]*)\n([\s\S]*?)^[ \t]*:::[ \t]*$/gm, (_, opts, body) => {
    const lines = body
      .trim()
      .split('\n')
      .filter(l => l.trim().startsWith('|'));
    if (!lines.length) return '';
    const stripCell = cell => cell.replace(/\{[^}]*\}/g, '').trim();
    const toRow = line => {
      const cells = line.split('|').slice(1, -1).map(stripCell);
      return '| ' + cells.join(' | ') + ' |';
    };
    const colCount = lines[0].split('|').slice(1, -1).length;
    const header = toRow(lines[0]);
    const sep = '| ' + Array(colCount).fill('---').join(' | ') + ' |';
    const bodyRows = lines.slice(1).map(toRow);
    return [header, sep, ...bodyRows].join('\n');
  });
}

// Точка входа конвертации в стандартный Markdown перед сохранением .md
function toStandardMarkdown(v) {
  // Блоки кода и инлайн-код переносятся как есть: преобразования применяются только вне их
  const store = [];
  let out = '';
  let last = 0;
  for (const [a, b] of _findCodeRanges(v)) {
    out += v.slice(last, a) + '\x02MDC' + store.length + '\x03';
    store.push(v.slice(a, b));
    last = b;
  }
  out += v.slice(last);
  out = _mdConvertCustomTables(out);
  out = _mdConvertImageAttrs(out);
  return out.replace(/\x02MDC(\d+)\x03/g, (_, i) => store[+i]);
}

// Разбирает текст .zmd-файла: отделяет метаданные от содержимого документа
function parseZmdText(text) {
  if (text.startsWith(ZMD_FM_OPEN)) {
    const closeIdx = text.indexOf(ZMD_FM_CLOSE);
    if (closeIdx !== -1) {
      const jsonStr = text.slice(ZMD_FM_OPEN.length, closeIdx).trim();
      const rest = text.slice(closeIdx + ZMD_FM_CLOSE.length).replace(/^\n+/, '');
      try {
        const meta = JSON.parse(jsonStr);
        return { meta, content: rest };
      } catch (e) {
        return { meta: null, content: text };
      }
    }
  }
  return { meta: null, content: text };
}

// Обработчик клика по кнопке «Открыть файл»
function onOpenFileClick() {
  const input = document.getElementById('fileOpenInput');
  input.value = '';
  input.click();
}

// Читает выбранный пользователем файл (.md/.zmd/.txt и др.) и загружает его в редактор
async function handleFileOpenInput(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (!file) return;
  if (!(await confirmAiNav())) return;
  const stopBusy = startBusy('loadingFile'); // индикатор на время чтения и открытия файла
  try {
    await openFileObject(file);
  } finally {
    stopBusy();
  }
}

// Расширения, с которыми приложение регистрируется в ОС (должны совпадать с file_handlers в manifest.webmanifest)
const ZMD_FILE_EXT_RE = /\.(zmd|md|markdown|text|txt|docx|pdf)$/i;

// Файл DOCX/PDF, экспортированный из Złoty MD и затем изменённый: открыть исходный документ или
// преобразовать текущее содержимое
// Результат: true — исходный документ, false — преобразовать, null — «Отмена» (файл не открывается).
// Раньше Esc и щелчок по фону выбирали «преобразовать»; теперь они только отменяют (Apple HIG)
async function _askImportSource(file) {
  const r = await showConfirmModal(tr('importEditedMsg'), {
    title: file.name || '',
    ok: tr('importRestore'),
    alt: tr('importConvert')
  });
  return r === 'alt' ? false : r ? true : null;
}

// ---------- Кодировка текстовых файлов ----------
// Кодировка открываемого файла определяется автоматически (js/encoding.js: BOM → однозначные признаки →
// строгий UTF-8 → статистика), и текст сразу преобразуется в Unicode: документы хранятся и сохраняются
// только в UTF-8 с переводами строк LF. Если кодировку определить не удалось, её выбирают в окне со списком
// и предпросмотром.
const PLAIN_TEXT_EXT_RE = /\.(txt|text)$/i;

// Временно убирает индикатор занятости (на время модального окна)
async function _withoutBusy(fn) {
  const saved = _busyStack.splice(0);
  _renderBusy();
  try {
    return await fn();
  } finally {
    _busyStack.unshift(...saved);
    _renderBusy();
  }
}

// Заполняет <select> кодировками, сгруппированными по письменности
function _fillEncodingSelect(sel, value) {
  if (!sel || !window.ZmdEncoding) return;
  sel.replaceChildren();
  ZmdEncoding.options(currentLang).forEach(g => {
    const og = document.createElement('optgroup');
    og.label = g.label;
    g.items.forEach(it => {
      const o = document.createElement('option');
      o.value = it.id;
      o.textContent = it.label;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
  sel.value = value && ZmdEncoding.isKnown(value) ? value : 'utf-8';
}

// Окно выбора кодировки (если автоматически определить не удалось). Возвращает id кодировки или null
function chooseEncodingModal(bytes, fileName, guess) {
  return _withoutBusy(
    () =>
      new Promise(resolve => {
        const overlay = document.getElementById('encOverlay');
        const modal = document.getElementById('encModal');
        const sel = document.getElementById('encSelect');
        const preview = document.getElementById('encPreview');
        const warn = document.getElementById('encWarn');
        const okBtn = document.getElementById('encOkBtn');
        const cancelBtn = document.getElementById('encCancelBtn');
        const prevFocus = document.activeElement;
        document.getElementById('encMsg').textContent = tr('encMsg').replace('{name}', fileName || '');
        _fillEncodingSelect(sel, guess);
        const head = bytes.subarray(0, 64 * 1024);
        const update = () => {
          const text = ZmdEncoding.decode(head, sel.value).replace(/^\uFEFF/, '');
          const lines = text.replace(/\r\n?/g, '\n').split('\n').slice(0, 40).join('\n');
          preview.textContent = lines.length > 3000 ? lines.slice(0, 3000) + '…' : lines;
          const bad = (text.match(/�/g) || []).length;
          warn.textContent = bad ? tr('encReplaced').replace('{n}', bad.toLocaleString(currentLang)) : '';
          warn.classList.toggle('show', !!bad);
        };
        update();
        overlay.classList.add('open');
        modal.classList.add('open');
        sel.focus();
        const done = val => {
          overlay.classList.remove('open');
          modal.classList.remove('open');
          sel.removeEventListener('change', update);
          okBtn.removeEventListener('click', onOk);
          cancelBtn.removeEventListener('click', onCancel);
          overlay.removeEventListener('click', onCancel);
          document.removeEventListener('keydown', onKey, true);
          if (prevFocus && typeof prevFocus.focus === 'function' && document.contains(prevFocus)) {
            try {
              prevFocus.focus({ preventScroll: true });
            } catch (e) {}
          }
          resolve(val);
        };
        const onOk = () => done(sel.value);
        const onCancel = () => done(null);
        const onKey = e => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            done(null);
          } else if (e.key === 'Tab') {
            const items = [sel, cancelBtn, okBtn];
            const i = items.indexOf(document.activeElement);
            e.preventDefault();
            items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length].focus();
          }
        };
        sel.addEventListener('change', update);
        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
        overlay.addEventListener('click', onCancel);
        document.addEventListener('keydown', onKey, true);
      })
  );
}

// Читает текстовый файл и преобразует его в Unicode (переводы строк — LF).
// Возвращает текст или null, если выбор кодировки отменён
async function readTextFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text;
  const r = window.ZmdEncoding ? ZmdEncoding.detect(bytes) : { status: 'detected', text: new TextDecoder().decode(bytes) };
  if (r.status === 'detected') {
    text = r.text;
  } else {
    const encoding = await chooseEncodingModal(bytes, file.name, r.guess);
    if (!encoding) return null;
    text = ZmdEncoding.decode(bytes, encoding);
  }
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

// Скачивание текстового файла (Markdown, .zmd, .txt) — всегда UTF-8
function downloadTextFile(text, fileName, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// Открывает объект File как новый документ: общий код для диалога «Открыть файл» и запуска из ОС (PWA file handler)
async function openFileObject(file) {
  let text;
  let read = null; // результат чтения текстового файла
  const importKind = window.ZmdImport ? ZmdImport.kind(file) : null;
  if (importKind) {
    // DOCX и PDF: исходный документ (если файл экспортирован из Złoty MD) или преобразование в Markdown
    const stopBusy = startBusy('importingFile');
    try {
      const res = await ZmdImport.open(file, () => _askImportSource(file));
      if (!res) return; // пользователь отменил открытие
      text = res.text;
    } catch (e) {
      console.warn('Import failed:', e);
      stopBusy();
      await showErrorModal(
        e && e.code === 'pdf-no-text' ? tr('pdfNoText') : tr('fileImportFailed').replace('{name}', file.name || '')
      );
      return;
    } finally {
      stopBusy();
    }
  } else {
    try {
      read = await readTextFile(file);
    } catch (e) {
      console.warn('Failed to read file:', e);
      await showErrorModal(tr('fileOpenFailed').replace('{name}', file.name || ''));
      return;
    }
    if (read === null) return; // выбор кодировки отменён
    text = read;
  }
  // .txt/.text — обычный текст: открываем как есть, без разбора метаданных Złoty MD
  const { meta, content } = PLAIN_TEXT_EXT_RE.test(file.name || '') ? { meta: null, content: text } : parseZmdText(text);
  const baseName = file.name.replace(ZMD_FILE_EXT_RE, '');

  if (!(await confirmLeaveDoc())) return;
  const id = genDocId();
  const data = {
    name: (meta && meta.name) || baseName || untitledDocName(),
    content: content,
    fontSizes: Object.assign({ ...FONT_DEFAULTS }, (meta && meta.fontSizes) || {}),
    scrollEd: 0,
    scrollPv: 0
  };
  await persistDocRecord(id, data);
  await updateDocIndex(list => list.unshift({ id, name: data.name, updatedAt: Date.now() }));
  await switchToDoc(id);
  closeDocsPanel();
}

// PWA: обработка файлов, которые ОС передаёт приложению («Открыть с помощью» / двойной клик по файлу)
let _launchFilesChain = Promise.resolve(); // очередь, чтобы несколько файлов открывались строго по одному
function initLaunchQueue() {
  if (!('launchQueue' in window) || !window.launchQueue || typeof window.launchQueue.setConsumer !== 'function') return;
  window.launchQueue.setConsumer(launchParams => {
    if (!launchParams || !launchParams.files || !launchParams.files.length) return;
    const handles = Array.from(launchParams.files);
    // Индикатор включаем сразу при получении файлов: приложение может ещё инициализироваться
    _launchFilesChain = _launchFilesChain.then(async () => {
      let stopBusy = startBusy('loadingFile');
      try {
        await appReady; // ждём, пока загрузятся язык, настройки и список документов
        for (const handle of handles) {
          let file = null;
          try {
            file = await handle.getFile();
          } catch (e) {
            console.warn('Failed to get launched file:', e);
            stopBusy(); // не держим индикатор под модальным окном ошибки
            await showErrorModal(tr('fileOpenFailed').replace('{name}', handle.name || ''));
            stopBusy = startBusy('loadingFile');
            continue;
          }
          stopBusy(); // и под диалогом подтверждения
          const proceed = await confirmAiNav();
          stopBusy = startBusy('loadingFile');
          if (!proceed) break;
          await openFileObject(file);
        }
      } finally {
        stopBusy();
      }
    }).catch(err => console.warn('Launch queue error:', err));
  });
}
// Заголовок документа для HTML, PDF и .zmd — имя документа из списка сохранённых документов
// (первый заголовок H1 не используется)
function getDocTitle() {
  const name = ((currentDocMeta && currentDocMeta.name) || '').trim();
  return name || untitledDocName() || 'document';
}
// Скачивает документ как автономный HTML-файл
function downloadHTML() {
  if (!ed.value.trim()) return;
  const title = getDocTitle();
  const html = buildPreviewHTML(title);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = title.replace(/[\\/:*?"<>|]/g, '_') + '.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
// HTML документа для PDF и печати: превью без кнопок копирования кода + поля страницы
function buildPdfHTML(title) {
  const pdfCSS = `
    @page{margin:20mm}
    body{font-family:var(--font);background:#fff;color:#202124;padding:0;max-width:none;margin:0;line-height:1.85}
    @media print{body{padding:0}}
    .md .zmd-pagebreak{display:block;break-after:page;height:0;margin:0;padding:0;border:0;overflow:hidden}
  `;
  const baseHTML = buildPreviewHTML(title, { copyButtons: false, pageBreaks: true });
  return baseHTML.replace('</style>', pdfCSS + '</style>');
}

// Число страниц PDF в строке статистики. Считается в фоне после паузы в наборе
// (та же раскладка и те же разрывы страниц, что и при экспорте в PDF)
const PDF_PAGES_DELAY_MS = 1200;
let _pdfPagesTimer = null;
let _pdfPagesRunning = false;
let _pdfPagesDirty = false;
let _pdfPagesSeq = 0;
let _pdfPagesSkipped = false;
// Последний посчитанный документ: тот же HTML (например, после смены языка интерфейса или
// повторного рендера без правок) не раскладывается заново
let _pdfPagesLastHtml = null;
let _pdfPagesLastCount = null;
// Идёт экспорт в PDF: фоновый подсчёт страниц ждёт его окончания, чтобы не нагружать браузер вдвойне
let _pdfExporting = false;
// Строка состояния может быть скрыта (например, при печати) — пересчёт, когда чип снова виден
const _pdfPagesOnShow = () => {
  if (_pdfPagesSkipped) schedulePdfPageCount();
};
window.addEventListener('resize', _pdfPagesOnShow);
['(max-width: 768px)', '(max-width: 1100px)'].forEach(q => {
  const mq = window.matchMedia && window.matchMedia(q);
  if (mq && mq.addEventListener) mq.addEventListener('change', _pdfPagesOnShow);
});
// Кэш раскладки страниц (localStorage): после перезагрузки или при возврате к документу число
// страниц и их разметка показываются сразу, если HTML для PDF не изменился
const PDF_LAYOUT_CACHE_KEY = 'zmd_pdf_layouts';
const PDF_LAYOUT_CACHE_MAX = 12;
// Для какого документа уже показан результат: первый подсчёт для документа — без паузы набора
let _pdfPagesDocId = {}; // «ещё ни одного документа»
// currentDocId объявлен ниже; до его объявления (ранний рендер при запуске) — undefined
function _pdfPagesCurDoc() {
  try {
    return currentDocId;
  } catch (e) {
    return undefined;
  }
}
function _pdfLayoutHash(s) {
  // Заголовок документа на раскладку не влияет (и при открытии документа задаётся позже содержимого)
  s = s.replace(/<title>[\s\S]*?<\/title>/, '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return s.length.toString(36) + '.' + (h >>> 0).toString(36);
}
function _pdfLayoutCacheRead() {
  try {
    const v = JSON.parse(localStorage.getItem(PDF_LAYOUT_CACHE_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}
function _pdfLayoutCacheGet(html) {
  const h = _pdfLayoutHash(html);
  return _pdfLayoutCacheRead().find(e => e && e.h === h) || null;
}
function _pdfLayoutCachePut(html, count) {
  try {
    const h = _pdfLayoutHash(html);
    const list = _pdfLayoutCacheRead().filter(e => e && e.h !== h);
    list.unshift({ h, count });
    localStorage.setItem(PDF_LAYOUT_CACHE_KEY, JSON.stringify(list.slice(0, PDF_LAYOUT_CACHE_MAX)));
  } catch (e) {}
}
function _pdfPagesApply(pc, html, n) {
  _pdfPagesLastHtml = html;
  _pdfPagesLastCount = n;
  _pdfPagesDocId = _pdfPagesCurDoc();
  pc.textContent = Number(n).toLocaleString();
}
function schedulePdfPageCount() {
  // Всё, что меняет страницы PDF, меняет и печатный предпросмотр
  schedulePrintPreview();
  const pc = document.getElementById('pc');
  if (!pc) return;
  _pdfPagesSeq++;
  clearTimeout(_pdfPagesTimer);
  if (!ed.value.trim()) {
    pc.textContent = '0';
    pc.parentElement.classList.remove('busy');
    return;
  }
  // Документ только что открыт (перезагрузка, переключение): сначала кэш, иначе считаем сразу
  // (до открытия сохранённого документа — ранний рендер при запуске — обычный порядок).
  // Результат подсчёта, идущего сейчас, устареет сам: номер подсчёта (seq) уже другой
  const cur = _pdfPagesCurDoc();
  const fresh = !!cur && _pdfPagesDocId !== cur;
  if (fresh) {
    const html = buildPdfHTML(getDocTitle());
    const hit = _pdfLayoutCacheGet(html);
    if (hit) {
      _pdfPagesApply(pc, html, hit.count);
      pc.parentElement.classList.remove('busy');
      return;
    }
  }
  pc.parentElement.classList.add('busy');
  _pdfPagesTimer = setTimeout(runPdfPageCount, fresh ? 0 : PDF_PAGES_DELAY_MS);
}
async function runPdfPageCount() {
  const pc = document.getElementById('pc');
  if (!pc || !window.ZmdPdf || !window.ZmdPdf.countPages) return;
  // Чип скрыт (узкий экран) — не тратим ресурсы; пересчёт при его появлении
  if (!pc.getClientRects().length) {
    pc.parentElement.classList.remove('busy');
    _pdfPagesSkipped = true;
    return;
  }
  _pdfPagesSkipped = false;
  if (_pdfPagesRunning || _pdfExporting) {
    _pdfPagesDirty = true;
    return;
  }
  const html = buildPdfHTML(getDocTitle());
  if (html === _pdfPagesLastHtml && _pdfPagesLastCount !== null) {
    pc.textContent = Number(_pdfPagesLastCount).toLocaleString();
    pc.parentElement.classList.remove('busy');
    return;
  }
  _pdfPagesRunning = true;
  const seq = _pdfPagesSeq;
  try {
    const n = await window.ZmdPdf.countPages(html);
    _pdfLayoutCachePut(html, n);
    if (seq === _pdfPagesSeq) {
      _pdfPagesApply(pc, html, n);
    } else {
      _pdfPagesLastHtml = html;
      _pdfPagesLastCount = n;
    }
  } catch (e) {
    console.warn('PDF page count failed:', e);
    if (seq === _pdfPagesSeq) pc.textContent = '—';
  } finally {
    _pdfPagesRunning = false;
    if (seq === _pdfPagesSeq) pc.parentElement.classList.remove('busy');
    if (_pdfPagesDirty || seq !== _pdfPagesSeq) {
      _pdfPagesDirty = false;
      clearTimeout(_pdfPagesTimer);
      // Для только что открытого документа ещё ничего не показано — без паузы набора
      const cur = _pdfPagesCurDoc();
      _pdfPagesTimer = setTimeout(runPdfPageCount, cur && _pdfPagesDocId !== cur ? 0 : PDF_PAGES_DELAY_MS);
    }
  }
}

// ── Печатный предпросмотр в правой панели ──
// Вместо обычного превью показываются листы A4 — те же страницы и разрывы, что и в экспортируемом
// PDF (раскладку делает js/pdf-export.js тем же кодом, что и при экспорте). Обновляется после паузы
// в наборе; новый iframe готовится скрыто и подменяет старый, сохраняя прокрутку
const PRINT_PV_KEY = 'zmd-print-preview';
const PRINT_PV_DELAY_MS = 900;
let _printPv = false;
try {
  _printPv = localStorage.getItem(PRINT_PV_KEY) === '1';
} catch (_) {}
let _printPvTimer = null;
let _printPvRunning = false;
let _printPvDirty = false;
let _printPvSeq = 0;
let _printPvPages = 0;

function togglePrintPreview(on) {
  _printPv = on === undefined ? !_printPv : !!on;
  try {
    localStorage.setItem(PRINT_PV_KEY, _printPv ? '1' : '0');
  } catch (_) {}
  _applyPrintPreviewMode();
  if (_printPv) schedulePrintPreview(0);
}

function _applyPrintPreviewMode() {
  const box = document.getElementById('pvPrint');
  const btn = document.getElementById('pvPrintBtn');
  if (!box || !btn) return;
  pv.classList.toggle('pv-behind-print', _printPv);
  box.style.display = _printPv ? '' : 'none';
  btn.classList.toggle('on', _printPv);
  btn.setAttribute('aria-pressed', _printPv ? 'true' : 'false');
  // Тот же переключатель в настройках
  const tog = document.getElementById('printPreviewToggle');
  if (tog) tog.setAttribute('aria-checked', _printPv ? 'true' : 'false');
  if (!_printPv) {
    // Выключили — освобождаем память (копии документа на каждой странице)
    clearTimeout(_printPvTimer);
    _printPvSeq++;
    box.querySelectorAll('iframe').forEach(f => f.remove());
    box.classList.remove('busy');
    _printPvPages = 0;
  }
  _updatePrintPvLabel();
}

function _updatePrintPvLabel() {
  const el = document.getElementById('pvPrintPages');
  if (!el) return;
  el.textContent =
    _printPv && _printPvPages ? tr('printPreviewPages').replace('{n}', _printPvPages.toLocaleString()) : '';
}

function _showPrintPvMsg(key) {
  const msg = document.getElementById('pvPrintMsg');
  if (!msg) return;
  msg.dataset.key = key || '';
  msg.textContent = key ? tr(key) : '';
  msg.classList.toggle('show', !!key);
}

function schedulePrintPreview(delay) {
  if (!_printPv) return;
  _printPvSeq++;
  clearTimeout(_printPvTimer);
  _printPvTimer = setTimeout(runPrintPreview, delay === undefined ? PRINT_PV_DELAY_MS : delay);
}

async function runPrintPreview() {
  const box = document.getElementById('pvPrint');
  if (!_printPv || !box) return;
  if (_printPvRunning) {
    _printPvDirty = true;
    return;
  }
  if (!ed.value.trim()) {
    box.querySelectorAll('iframe').forEach(f => f.remove());
    _printPvPages = 0;
    _updatePrintPvLabel();
    _showPrintPvMsg('printPreviewEmpty');
    return;
  }
  if (!window.ZmdPdf || !window.ZmdPdf.preview) {
    _showPrintPvMsg('printPreviewFailed');
    return;
  }
  _printPvRunning = true;
  const seq = _printPvSeq;
  box.classList.add('busy');
  try {
    const res = await window.ZmdPdf.preview(box, buildPdfHTML(getDocTitle()));
    // Пока шла раскладка, режим выключили — результат не нужен
    if (!_printPv) {
      res.iframe.remove();
      return;
    }
    const old = Array.from(box.querySelectorAll('iframe')).filter(f => f !== res.iframe);
    let scrollY = 0;
    try {
      scrollY = old.length ? old[old.length - 1].contentWindow.scrollY : 0;
    } catch (_) {}
    res.iframe.style.visibility = '';
    try {
      res.iframe.contentWindow.scrollTo(0, scrollY);
    } catch (_) {}
    old.forEach(f => f.remove());
    _printPvPages = res.pages;
    _updatePrintPvLabel();
    _showPrintPvMsg('');
  } catch (e) {
    console.warn('Print preview failed:', e);
    if (seq === _printPvSeq) _showPrintPvMsg('printPreviewFailed');
  } finally {
    _printPvRunning = false;
    box.classList.remove('busy');
    if (_printPv && (_printPvDirty || seq !== _printPvSeq)) {
      _printPvDirty = false;
      schedulePrintPreview();
    }
  }
}
// Режим панели запоминается между запусками
_applyPrintPreviewMode();

// Создаёт PDF через jsPDF + html() (js/pdf-export.js) из того же HTML, что и печать,
// и скачивает его под именем документа. Если экспорт невозможен (например, без сети при пустом кэше),
// используется прежний способ — диалог печати
async function executePdfDownload() {
  // Повторное нажатие во время экспорта не запускает второй экспорт параллельно
  if (_pdfExporting) return;
  const title = getDocTitle();
  const pdfHTML = buildPdfHTML(title);

  if (window.ZmdPdf) {
    const stopBusy = startBusy('pdfGenerating');
    _pdfExporting = true;
    try {
      let source = null;
      try {
        source = await encodeZmdSource(buildZmdText());
      } catch (e) {}
      await window.ZmdPdf.save(pdfHTML, { title, lang: currentLang, source });
      return;
    } catch (e) {
      console.warn('PDF export failed, falling back to the print dialog:', e);
    } finally {
      _pdfExporting = false;
      stopBusy();
      // Подсчёт страниц, отложенный на время экспорта
      if (_pdfPagesDirty) {
        _pdfPagesDirty = false;
        clearTimeout(_pdfPagesTimer);
        _pdfPagesTimer = setTimeout(runPdfPageCount, PDF_PAGES_DELAY_MS);
      }
    }
  }
  printPdfViaDialog(pdfHTML);
}

// Запасной вариант: диалог печати браузера (сохранение в PDF средствами браузера)
function printPdfViaDialog(pdfHTML) {
  let iframe = document.getElementById('_pdfIframe');
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = '_pdfIframe';
    iframe.style.cssText =
      'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;border:none;visibility:hidden';
    document.body.appendChild(iframe);
  }

  iframe.onload = () => {
    setTimeout(() => {
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      const s = doc.createElement('script');
      s.textContent = `window.print();`;
      doc.body.appendChild(s);
    }, 800);
  };

  iframe.srcdoc = pdfHTML;
}

const COPY_SVG = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="9" height="11" rx="1.5"/><path d="M3 12H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v1"/></svg>`;
const CHECK_SVG = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 9 6 13 14 4"/></svg>`;

// Значки интерфейса (SVG вместо символов ✓ ✕ ⚠ ⬇ ● ✎ × и эмодзи): одинаково выглядят во всех шрифтах,
// не превращаются в цветные эмодзи Twemoji и не попадают в переводимые строки.
const _ZI_OPEN =
  '<svg class="zi" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
const ZI = {
  check: _ZI_OPEN + '<path d="M2.8 8.4 6.2 11.8 13.2 4.4"/></svg>',
  close: _ZI_OPEN + '<path d="M4 4l8 8M12 4l-8 8"/></svg>',
  remove:
    '<svg class="zi" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  warn:
    _ZI_OPEN +
    '<path d="M7.1 2.5a1 1 0 0 1 1.8 0l5.6 10a1 1 0 0 1-.9 1.5H2.4a1 1 0 0 1-.9-1.5Z"/><path d="M8 6.3v3"/><circle cx="8" cy="11.4" r=".9" fill="currentColor" stroke="none"/></svg>',
  edit: _ZI_OPEN + '<path d="M10.6 2.6a1.6 1.6 0 0 1 2.3 2.3L5.4 12.4l-3 .7.7-3Z"/><path d="M9.4 3.8l2.3 2.3"/></svg>',
  insert:
    _ZI_OPEN +
    '<path d="M8 2v7.6M4.8 6.6 8 9.8l3.2-3.2"/><path d="M2.5 10.5v1.8a1.7 1.7 0 0 0 1.7 1.7h7.6a1.7 1.7 0 0 0 1.7-1.7v-1.8"/></svg>',
  refresh:
    _ZI_OPEN +
    '<path d="M13.4 6.2A5.6 5.6 0 0 0 3.3 4.6L2.2 5.9M2.6 9.8a5.6 5.6 0 0 0 10.1 1.6l1.1-1.3"/><path d="M2.2 2.6v3.3h3.3M13.8 13.4v-3.3h-3.3"/></svg>',
  fileText:
    _ZI_OPEN +
    '<path d="M9.5 1.5H4.3a1.6 1.6 0 0 0-1.6 1.6v9.8a1.6 1.6 0 0 0 1.6 1.6h7.4a1.6 1.6 0 0 0 1.6-1.6V5.3Z"/><path d="M9.5 1.5v3.8h3.8"/><path d="M5.4 8.6h5.2M5.4 11.2h3.6"/></svg>',
  filePdf:
    _ZI_OPEN +
    '<path d="M9.5 1.5H4.3a1.6 1.6 0 0 0-1.6 1.6v9.8a1.6 1.6 0 0 0 1.6 1.6h7.4a1.6 1.6 0 0 0 1.6-1.6V5.3Z"/><path d="M9.5 1.5v3.8h3.8"/><path d="M5.4 11.6V8.4h1a1 1 0 0 1 0 2h-1"/></svg>',
  dots:
    '<svg class="zi zi-dots" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="3" cy="8" r="1.6"/><circle cx="8" cy="8" r="1.6"/><circle cx="13" cy="8" r="1.6"/></svg>'
};

// Значок + подпись: подпись в отдельном <span data-i18n>, чтобы applyLang менял только текст
function _ziLabel(icon, key, text) {
  return ZI[icon] + `<span data-i18n="${key}">${_escZi(text != null ? text : tr(key))}</span>`;
}
function _escZi(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
// Вставляет текст в элемент; символ ↻ в переводах (ссылка на кнопку обновления) заменяется тем же SVG
function _ziText(el, text) {
  String(text)
    .split('↻')
    .forEach((part, i) => {
      if (i) el.insertAdjacentHTML('beforeend', ZI.refresh);
      if (part) el.appendChild(document.createTextNode(part));
    });
}

const LANG_NAMES = {
  javascript: 'JavaScript',
  js: 'JavaScript',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  python: 'Python',
  py: 'Python',
  ruby: 'Ruby',
  rb: 'Ruby',
  java: 'Java',
  go: 'Go',
  rust: 'Rust',
  rs: 'Rust',
  cpp: 'C++',
  c: 'C',
  csharp: 'C#',
  cs: 'C#',
  php: 'PHP',
  swift: 'Swift',
  kotlin: 'Kotlin',
  kt: 'Kotlin',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  sass: 'SCSS',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  toml: 'TOML',
  xml: 'XML',
  sql: 'SQL',
  graphql: 'GraphQL',
  sh: 'Shell',
  bash: 'Bash',
  zsh: 'Zsh',
  fish: 'Fish',
  powershell: 'PowerShell',
  diff: 'diff',
  patch: 'diff',
  tex: 'LaTeX',
  latex: 'LaTeX',
  markdown: 'Markdown',
  md: 'Markdown',
  r: 'R',
  julia: 'Julia',
  scala: 'Scala',
  haskell: 'Haskell',
  elixir: 'Elixir',
  erlang: 'Erlang',
  dart: 'Dart',
  lua: 'Lua',
  vim: 'Vim',
  dockerfile: 'Dockerfile'
};

// Экранирование спецсимволов HTML для безопасного вывода
function _esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Делит HTML подсветки (hljs) на строки: открытые <span> закрываются в конце строки
// и открываются снова в начале следующей, чтобы каждую строку можно было обернуть отдельно
function _splitHighlightedLines(html) {
  const out = [];
  const open = [];
  let cur = '';
  html.replace(/(<span[^>]*>)|(<\/span>)|([^<]+)/g, (_, o, c, text) => {
    if (o) {
      open.push(o);
      cur += o;
    } else if (c) {
      open.pop();
      cur += c;
    } else {
      const parts = text.split('\n');
      parts.forEach((p, k) => {
        if (k) {
          out.push(cur + '</span>'.repeat(open.length));
          cur = open.join('');
        }
        cur += p;
      });
    }
    return '';
  });
  out.push(cur + '</span>'.repeat(open.length));
  return out;
}

// Подсвечивает строки кода на языке lang; null — если язык недоступен
function _highlightLines(lines, lang) {
  if (!lang || typeof hljs === 'undefined' || !hljs.getLanguage(lang)) return null;
  try {
    const html = hljs.highlight(lines.join('\n'), { language: lang, ignoreIllegals: true }).value;
    const res = _splitHighlightedLines(html);
    return res.length === lines.length ? res : null;
  } catch (e) {
    return null;
  }
}

// Применяет diff-разметку (добавлено/удалено) к блоку кода.
// Для diff_<язык> строки дополнительно раскрашиваются подсветкой синтаксиса этого языка
function applyDiff(pre, code) {
  // Исходный текст сохраняем: при повторном вызове (после загрузки языка) разметка уже заменена
  if (code._diffRaw == null) code._diffRaw = (code.textContent || '').replace(/\n$/, '');
  const lines = code._diffRaw.split('\n');
  const kinds = lines.map(line =>
    /^\+\+\+|^---/.test(line)
      ? 'meta~'
      : line.startsWith('+')
        ? 'add'
        : line.startsWith('-')
          ? 'del'
          : line.startsWith('@@')
            ? 'meta@'
            : 'ctx'
  );
  const texts = lines.map((line, k) => (kinds[k] === 'add' || kinds[k] === 'del' ? line.slice(1) : line));

  const m = (code.className.match(/language-diff_(\S+)/i) || [])[1];
  let lang = m ? m.toLowerCase() : '';
  lang = HLJS_ALIAS[lang] || lang;
  // Уже загруженный дополнительный язык (ps1 → powershell и т.п.)
  if (lang && typeof hljs !== 'undefined' && !hljs.getLanguage(lang) && HLJS_EXTRA[lang] && hljs.getLanguage(HLJS_EXTRA[lang]))
    lang = HLJS_EXTRA[lang];
  let hl = null;
  if (lang) {
    if (typeof hljs !== 'undefined' && hljs.getLanguage(lang)) {
      // Старая и новая версии подсвечиваются отдельно, чтобы многострочные конструкции
      // (строки, комментарии) одной версии не «протекали» в другую
      hl = new Array(lines.length);
      // Сначала новая версия (её подсветка достаётся и строкам контекста), затем старая
      for (const side of ['add', 'del']) {
        const idx = kinds.map((k, n) => (k === side || k === 'ctx' ? n : -1)).filter(n => n >= 0);
        const res = _highlightLines(idx.map(n => texts[n]), lang);
        if (!res) {
          hl = null;
          break;
        }
        idx.forEach((n, j) => {
          if (kinds[n] === side || hl[n] == null) hl[n] = res[j];
        });
      }
      if (hl) code.dataset.hl = lang;
    } else if (HLJS_EXTRA[lang] && !code._diffLoading) {
      // Язык не входит в основную сборку: загружаем и раскрашиваем повторно
      code._diffLoading = true;
      const extra = HLJS_EXTRA[lang];
      loadHljsLanguage(extra)
        .then(() => {
          if (code.isConnected && hljs.getLanguage(extra)) applyDiff(pre, code);
        })
        .catch(() => {})
        .finally(() => {
          code._diffLoading = false;
        });
    }
  }

  const CLS = { add: 'diff-add', del: 'diff-del', ctx: 'diff-ctx', 'meta~': 'diff-meta', 'meta@': 'diff-meta' };
  const MARK = { add: '+', del: '−', ctx: ' ', 'meta~': '~', 'meta@': '@' };
  const inner = lines
    .map((line, k) => {
      const kind = kinds[k];
      const body = hl && hl[k] != null && !kind.startsWith('meta') ? hl[k] : _esc(texts[k]);
      return `<span class="${CLS[kind]}" data-mark="${MARK[kind]}">${body}</span>`;
    })
    .join('');
  code.innerHTML = `<span class="diff-wrap">${inner}</span>`;
}

// Подсветка синтаксиса (highlight.js). Основная сборка содержит распространённые языки;
// остальные из LANG_NAMES подгружаются по требованию при первом блоке на этом языке
const HLJS_LANG_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/languages/';
// Имена языков, которых нет в основной сборке → файл языка
const HLJS_EXTRA = {
  julia: 'julia',
  scala: 'scala',
  haskell: 'haskell',
  hs: 'haskell',
  elixir: 'elixir',
  ex: 'elixir',
  exs: 'elixir',
  erlang: 'erlang',
  erl: 'erlang',
  dart: 'dart',
  vim: 'vim',
  dockerfile: 'dockerfile',
  docker: 'dockerfile',
  powershell: 'powershell',
  ps1: 'powershell',
  pwsh: 'powershell',
  // LaTeX подключается сразу в ZlotyMD.html; здесь — повторная попытка, если тот файл не загрузился
  latex: 'latex',
  tex: 'latex'
};
// Языки без собственного описания — ближайший по синтаксису
const HLJS_ALIAS = { fish: 'bash', zsh: 'bash', sass: 'scss', toml: 'ini' };
const _hljsLoading = new Map();

function loadHljsLanguage(name) {
  if (_hljsLoading.has(name)) return _hljsLoading.get(name);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = HLJS_LANG_BASE + name + '.min.js';
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  }).catch(e => {
    // Без сети язык остаётся без подсветки; следующая попытка — при следующем рендере
    _hljsLoading.delete(name);
    throw e;
  });
  _hljsLoading.set(name, p);
  return p;
}

function highlightCode(code, lang) {
  try {
    code.innerHTML = hljs.highlight(code.textContent, { language: lang, ignoreIllegals: true }).value;
    code.dataset.hl = lang;
  } catch (e) {
    console.warn('Highlight failed:', lang, e);
  }
}

// Раскрашивает блоки кода с указанным языком (diff — отдельная разметка, его не трогаем)
function highlightCodeBlocks(root) {
  if (typeof hljs === 'undefined') return;
  root.querySelectorAll('pre code').forEach(code => {
    if (code.dataset.hl) return;
    const cls = (code.className.match(/language-(\S+)/) || [])[1];
    if (!cls) return;
    let lang = cls.toLowerCase();
    if (lang === 'diff' || lang === 'patch' || lang.startsWith('diff_')) return;
    lang = HLJS_ALIAS[lang] || lang;
    if (hljs.getLanguage(lang)) {
      highlightCode(code, lang);
      return;
    }
    const extra = HLJS_EXTRA[lang];
    if (!extra) return;
    loadHljsLanguage(extra)
      .then(() => {
        if (code.isConnected && !code.dataset.hl && hljs.getLanguage(extra)) highlightCode(code, extra);
      })
      .catch(() => {});
  });
}

// Экранирует текст для вставки в innerHTML
function _escText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
// Подпись кнопки копирования, которую applyLang обновляет при смене языка
function _cpLabel(key) {
  return `<span data-i18n="${key}">${_escText(tr(key))}</span>`;
}

// Добавляет кнопки копирования к каждому блоку кода в превью
function addCopyBtns() {
  mo.querySelectorAll('pre').forEach(pre => {
    if (pre.querySelector('.pre-header')) return;
    const code = pre.querySelector('code');

    const cls = code ? (code.className.match(/language-(\S+)/) || [])[1] : '';

    const diffLangMatch = cls && cls.match(/^diff_(.+)$/i);
    const isDiff = cls === 'diff' || cls === 'patch' || !!diffLangMatch;

    const badgeCls = diffLangMatch ? diffLangMatch[1].toLowerCase() : (cls || '').toLowerCase();
    const badgeLabel = diffLangMatch
      ? LANG_NAMES[badgeCls] || diffLangMatch[1]
      : cls
        ? LANG_NAMES[badgeCls] || cls
        : '';

    const header = document.createElement('div');
    header.className = 'pre-header';

    if (badgeLabel) {
      const badge = document.createElement('span');
      badge.className = 'lang-badge';
      badge.textContent = badgeLabel;
      header.appendChild(badge);
    }

    const btn = document.createElement('button');
    btn.className = 'cpbtn';
    // Подпись в <span data-i18n>: applyLang меняет её при смене языка без повторного рендера
    btn.innerHTML = COPY_SVG + _cpLabel('codeCopy');
    btn.addEventListener('click', () => {
      const text = code ? code.innerText : pre.innerText;
      navigator.clipboard.writeText(text).then(() => {
        btn.innerHTML = CHECK_SVG + _cpLabel('codeCopied');
        btn.classList.add('ok');
        setTimeout(() => {
          btn.innerHTML = COPY_SVG + _cpLabel('codeCopy');
          btn.classList.remove('ok');
        }, 2000);
      });
    });
    header.appendChild(btn);

    const body = document.createElement('div');
    body.className = isDiff ? 'pre-body pre-body--diff' : 'pre-body';
    while (pre.firstChild) body.appendChild(pre.firstChild);

    pre.appendChild(header);
    pre.appendChild(body);

    if (isDiff && code) applyDiff(pre, code);
  });
}

// ── Защита кода ──
// Блоки кода и `инлайн-код` заменяются токенами в самом начале render(), до всех остальных
// преобразований (LaTeX, TikZ, Mermaid, таблицы, HTML), и возвращаются на место прямо перед
// marked.parse. Поэтому внутри кода ничего не рендерится — только подсветка синтаксиса и diff.
const CODE_TOKEN_RE = /\x02CODE(\d+)\x03/g;
let _codeStore = [];

// Ширина отступа строки (табуляция — до ближайшей позиции, кратной 4)
function _indentWidth(s) {
  let w = 0;
  for (const ch of s) {
    if (ch === ' ') w++;
    else if (ch === '\t') w += 4 - (w % 4);
    else break;
  }
  return w;
}

// Снимает с начала строки не больше maxBq маркеров цитаты «>»
function _stripQuote(line, maxBq) {
  let pos = 0;
  let bq = 0;
  let m;
  while (bq < maxBq && (m = /^ {0,3}>[ \t]?/.exec(line.slice(pos)))) {
    pos += m[0].length;
    bq++;
  }
  return { bq, rest: line.slice(pos) };
}

// Разбирает строку: уровень цитаты, есть ли маркер списка, колонка и текст после префиксов
function _codeLineInfo(line) {
  const { bq, rest: afterQuote } = _stripQuote(line, Infinity);
  let rest = afterQuote;
  let list = false;
  let col = 0;
  let m;
  while ((m = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)/.exec(rest))) {
    col += _indentWidth(m[0]) + m[0].trim().length + (m[0].length - m[0].trimEnd().length);
    rest = rest.slice(m[0].length);
    list = true;
  }
  const indent = _indentWidth(rest);
  return { bq, list, indent, col: col + indent, text: rest.trim() };
}

// Находит участки кода [начало, конец): огороженные блоки (``` и ~~~ по правилам CommonMark,
// в том числе внутри цитат и списков; незакрытый блок идёт до конца документа),
// блоки с отступом в 4 пробела и инлайн-код. Блоки ```mermaid / ```tikz и LaTeX-документы —
// не Markdown: обратные апострофы внутри них кодом не считаются
function _findCodeRanges(v) {
  const lines = v.split('\n');
  const starts = [];
  let off = 0;
  for (const l of lines) {
    starts.push(off);
    off += l.length + 1;
  }
  const lineEnd = i => starts[i] + lines[i].length;
  const blocks = []; // { a, b, code } — code: false для непрозрачных участков
  let inList = false;
  let prevBlank = true;
  let i = 0;
  // Непрозрачный участок от строки i до первой строки, подходящей под endRe
  const opaque = (endRe, from) => {
    let j = from;
    while (j < lines.length && !endRe.test(lines[j])) j++;
    if (j >= lines.length) return false;
    blocks.push({ a: starts[i], b: lineEnd(j), code: false });
    i = j + 1;
    prevBlank = false;
    return true;
  };
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      prevBlank = true;
      i++;
      continue;
    }
    const info = _codeLineInfo(line);
    if (info.list && info.bq === 0) inList = true;
    else if (prevBlank && info.bq === 0 && info.indent < 2) inList = false;

    if (info.bq === 0 && !inList) {
      const dg = /^\s*(`{3,}|~{3,})\s*(?:mermaid|tikz|math)\s*$/.exec(line);
      if (dg) {
        const endRe = new RegExp('^\\s*' + (dg[1][0] === '`' ? '`' : '~') + '{' + dg[1].length + ',}\\s*$');
        if (opaque(endRe, i + 1)) continue;
      }
    }

    const fence = /^(`{3,}|~{3,})(.*)$/.exec(info.text);
    if (
      fence &&
      (info.indent <= 3 || inList || info.list) &&
      !(fence[1][0] === '`' && fence[2].includes('`'))
    ) {
      const close = new RegExp('^' + (fence[1][0] === '`' ? '`' : '~') + '{' + fence[1].length + ',}[ \\t]*$');
      // Колонка содержимого пункта списка: непустая строка левее неё закрывает пункт, а с ним и блок
      const contentCol = info.list || inList ? info.col : 0;
      let j = i + 1;
      let end = -1;
      for (; j < lines.length; j++) {
        const { bq, rest } = _stripQuote(lines[j], info.bq);
        if (bq < info.bq) break; // цитата закончилась
        if (contentCol && rest.trim() && _indentWidth(rest) < contentCol) break;
        if (close.test(rest.trim())) {
          end = j;
          break;
        }
      }
      if (end < 0) {
        blocks.push({ a: starts[i], b: lineEnd(i), code: true, esc: true });
        i++;
        prevBlank = false;
        continue;
      }
      blocks.push({ a: starts[i], b: lineEnd(end), code: true });
      i = end + 1;
      prevBlank = false;
      continue;
    }

    // Блок с отступом (4+ пробела) вне списков и цитат, после пустой строки
    if (info.bq === 0 && !inList && prevBlank && _indentWidth(line) >= 4) {
      let j = i;
      let last = i;
      while (j < lines.length && (!lines[j].trim() || _indentWidth(lines[j]) >= 4)) {
        if (lines[j].trim()) last = j;
        j++;
      }
      blocks.push({ a: starts[i], b: lineEnd(last), code: true });
      i = last + 1;
      prevBlank = false;
      continue;
    }
    prevBlank = false;
    i++;
  }

  // Инлайн-код — в промежутках между блоками
  const ranges = [];
  const scanInline = (a, b) => {
    const s = v.slice(a, b);
    const re = /`+/g;
    let m;
    while ((m = re.exec(s))) {
      let start = m.index;
      let len = m[0].length;
      let bs = 0;
      for (let k = start - 1; k >= 0 && s[k] === '\\'; k--) bs++;
      if (bs % 2) {
        // Первый апостроф экранирован обратной косой чертой
        start++;
        len--;
        if (!len) continue;
      }
      // Закрывающая последовательность той же длины, не дальше конца абзаца (пустой строки)
      const re2 = /`+|\n[ \t]*(?=\n)/g;
      re2.lastIndex = start + len;
      let end = -1;
      let m2;
      while ((m2 = re2.exec(s))) {
        if (m2[0][0] === '\n') break;
        if (m2[0].length === len) {
          end = m2.index + len;
          break;
        }
      }
      if (end < 0) continue;
      ranges.push([a + start, a + end]);
      re.lastIndex = end;
    }
  };
  let from = 0;
  for (const bl of blocks) {
    scanInline(from, bl.a);
    if (bl.code) ranges.push([bl.a, bl.b, !!bl.esc]);
    from = bl.b;
  }
  scanInline(from, v.length);
  return ranges;
}

// Заменяет весь код в тексте токенами \x02CODE<n>\x03
function _protectCode(v) {
  _codeStore = [];
  const ranges = _findCodeRanges(v);
  if (!ranges.length) return v;
  let out = '';
  let last = 0;
  for (const [a, b, esc] of ranges) {
    out += v.slice(last, a);
    const piece = v.slice(a, b);
    _codeStore.push(esc ? piece.replace(/`{3,}|~{3,}/, m => m.replace(/./g, '\\$&')) : piece);
    out += '\x02CODE' + (_codeStore.length - 1) + '\x03';
    last = b;
  }
  return out + v.slice(last);
}

// Возвращает код на место (перед marked.parse и в тексте, который рендерится отдельно)
function _restoreCode(v) {
  return v.replace(CODE_TOKEN_RE, (_, i) => _codeStore[+i] ?? '');
}

const ESC_TOKEN = '\x02ESC';
const ESC_END = '\x03';
let _escStore = [];

const MD_SPECIAL = /\\(\\|[!\"#$%&'()*+,\-./:;<=>?@[\\\\]^_`{|}~])/g;

// Защищает экранированные Markdown-символы от обработки парсером (временная замена на токены)
function _protectEscapes(v) {
  _escStore = [];

  const OPAQUE_RE = /(\x02[^\x03]*\x03)/g;
  const parts = v.split(OPAQUE_RE);

  return parts
    .map((part, idx) => {
      // Код уже спрятан в токены (_protectCode), они пропускаются вместе с остальными
      if (idx % 2 === 1) return part;
      return part.replace(MD_SPECIAL, (_, ch) => {
        _escStore.push(ch);
        return ESC_TOKEN + (_escStore.length - 1) + ESC_END;
      });
    })
    .join('');
}

// Восстанавливает ранее защищённые экранированные символы после рендеринга
function _restoreEscapes(html) {
  return html.replace(new RegExp('\\x02ESC(\\d+)\\x03', 'g'), (_, i) => {
    const ch = _escStore[parseInt(i)];
    return ch.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  });
}

const LATEX_TOKEN = '\x02LTX';
const LATEX_END = '\x03';
let _latexStore = [];

// Окружения формул, которые можно писать прямо в тексте (без $$): \begin{align} … \end{align} и т.п.
const DISPLAY_ENVS = [
  'equation',
  'equation\\*',
  'align',
  'align\\*',
  'gather',
  'gather\\*',
  'multline',
  'multline\\*',
  'eqnarray',
  'eqnarray\\*',
  'flalign',
  'flalign\\*',
  'alignat',
  'alignat\\*',
  'split'
].join('|');
const DISPLAY_ENV_RE = new RegExp(
  `\\\\begin\\{(${DISPLAY_ENVS})\\}([\\s\\S]+?)\\\\end\\{\\1\\}`,
  'g'
);

// Рендерит формулу через KaTeX (инлайн или блочный режим)
function _katexRender(math, displayMode) {
  if (typeof katex === 'undefined')
    return displayMode ? `<div>$$${_esc(math)}$$</div>` : `<span>$${_esc(math)}$</span>`;
  const el = document.createElement(displayMode ? 'div' : 'span');
  katex.render(math, el, { displayMode, throwOnError: false, output: 'html' });
  // Исходник формулы: из него DOCX получает уравнения Word, TXT — текст формулы
  el.setAttribute('data-tex', math);
  return el.outerHTML;
}

// Временно заменяет LaTeX-формулы на токены, чтобы Markdown-парсер их не трогал
function _protectLatex(v) {
  _latexStore = [];
  const push = (type, math) => {
    // При выключенном HTML escapeHtmlTags уже заменил «<» и «>» в формуле — KaTeX нужны сами знаки
    if (!appSettings.htmlRendering) math = math.replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    _latexStore.push({ type, math });
    return LATEX_TOKEN + (_latexStore.length - 1) + LATEX_END;
  };
  v = v.replace(_diagramBlockRe('math'), (_, fence, lang, body) => push('block', _restoreCode(body).trim()));
  v = v.replace(/\$(\x02CODE\d+\x03)\$/g, (_, t) => push('inline', _restoreCode(t).replace(/^`+|`+$/g, '')));
  // Формула не должна захватывать токены (код, рисунки и т.п.): такие совпадения оставляем как есть
  const noTok = (full, fn) => (/[\x02\x03]/.test(full) ? full : fn());
  v = v.replace(DISPLAY_ENV_RE, full => noTok(full, () => push('block', full)));
  v = v.replace(/\$\$([^\x02\x03]+?)\$\$/g, (_, math) => push('block', math));
  v = v.replace(/\\\[([\s\S]+?)\\\]/g, (full, math) => noTok(full, () => push('block', math)));
  v = v.replace(/\\\((.+?)\\\)/g, (full, math) => noTok(full, () => push('inline', math)));
  v = v.replace(/(?<![\\$])\$(?![\s$])([^$\n\x02\x03]*?[^\s$\\])\$(?![\d$])/g, (_, math) => push('inline', math));
  return v;
}

// Восстанавливает LaTeX-формулы и рендерит их через KaTeX после обработки Markdown
function _restoreLatex(html) {
  const tokenRe = /\x02LTX(\d+)\x03/g;
  return (
    html
      // Внутри тега (alt и title картинки, title ссылки) разметка формулы закрыла бы кавычки
      // атрибута — там остаётся её исходник
      .replace(/<[a-zA-Z](?:[^<>"']|"[^"]*"|'[^']*')*>/g, tag =>
        tag.replace(tokenRe, (_, i) => {
          const { type, math } = _latexStore[parseInt(i)];
          const d = type === 'block' ? '$$' : '$';
          return escapeAttr(d + math + d);
        })
      )
      .replace(tokenRe, (_, i) => {
        const { type, math } = _latexStore[parseInt(i)];
        return _katexRender(math, type === 'block');
      })
  );
}

// Экранирование спецсимволов для встраивания кода Mermaid-диаграммы
function _mmdEsc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function _diagramBlockRe(kind) {
  return new RegExp(
    '^[ \\t]*(`{3,}|~{3,})[ \\t]*(' + kind + ')[ \\t]*\\n([\\s\\S]*?)^[ \\t]*\\1[`~]*[ \\t]*$',
    'gm'
  );
}
const MMD_BLOCK_RE = _diagramBlockRe('mermaid');
let _mmdStore = [];

// Заменяет блоки ```mermaid токенами (исходник диаграммы — в _mmdStore)
function _protectMermaid(v) {
  _mmdStore = [];
  return v.replace(MMD_BLOCK_RE, (_, fence, lang, body) => {
    _mmdStore.push(_restoreCode(body).trim());
    return `\n\n\x02MMD${_mmdStore.length - 1}\x03\n\n`;
  });
}

// Mermaid 10 называет SVG диаграммы «mermaid-<Date.now()>»: две диаграммы, нарисованные в одну
// миллисекунду, получают одинаковый id, и вторая рисуется внутрь первой. Ждём следующую миллисекунду
let _mmdLastMs = 0;
async function _mmdNextMs() {
  while (Date.now() <= _mmdLastMs) await new Promise(r => setTimeout(r, 1));
  _mmdLastMs = Date.now();
}

// Карточка ошибки Mermaid: заголовок (переводится вместе с интерфейсом) и сообщение парсера.
// Исходник диаграммы остаётся в data-src — экспорт и повторная отрисовка работают как раньше
async function _mmdShowError(node) {
  const wrap = node.closest('.mermaid-wrap');
  if (!wrap || wrap.querySelector('.mermaid-error')) return;
  let detail = '';
  try {
    await mermaid.parse(node.dataset.src || node.textContent || '');
  } catch (e) {
    detail = String((e && (e.message || e.str)) || '').trim();
  }
  // Mermaid мог уже удалить узел при новой отрисовке превью
  if (!wrap.isConnected || wrap.querySelector('.mermaid-error')) return;
  node.querySelectorAll('svg[aria-roledescription="error"]').forEach(svg => svg.remove());
  const errDiv = document.createElement('div');
  errDiv.className = 'mermaid-error';
  errDiv.innerHTML = _ziLabel(
    'warn',
    'mermaidSyntaxError',
    LANGS[currentLang]?.mermaidSyntaxError || LANGS['en'].mermaidSyntaxError
  );
  if (detail) {
    // Не <pre>: у .md pre — оформление блока кода. Не больше 8 строк, чтобы карточка не разрасталась
    const det = document.createElement('div');
    det.className = 'zerr-detail';
    det.textContent = detail.split('\n').slice(0, 8).join('\n');
    errDiv.appendChild(det);
  }
  wrap.appendChild(errDiv);
}

// Ставит на место токенов контейнеры диаграмм (рисует их mermaid.run в render)
function _restoreMermaid(html) {
  let idx = 0;
  return html.replace(/(?:<p>)?\x02MMD(\d+)\x03(?:<\/p>)?/g, (_, i) => {
    const src = _mmdStore[+i];
    if (src == null) return '';
    const uid = 'mmd-' + Date.now() + '-' + ++idx + '-' + Math.random().toString(36).slice(2, 7);
    const escaped = _mmdEsc(src);
    return (
      '<div class="mermaid-wrap"><div class="mermaid" id="' +
      uid +
      '" data-src="' +
      escaped.replace(/"/g, '&quot;') +
      '">' +
      escaped +
      '</div></div>'
    );
  });
}
// ── TikZ (TikZJax: TeX, скомпилированный в WebAssembly, рисует TikZ в SVG прямо в браузере) ──
const TIKZJAX_BASE = 'https://cdn.jsdelivr.net/npm/@drgrice1/tikzjax@1.0.0-beta24/dist';
// Пакеты, файлы которых есть в сборке TikZJax (tikz и xcolor уже загружены в ядро)
const TIKZ_SUPPORTED_PKGS = new Set([
  'amsbsy', 'amsfonts', 'amsgen', 'amsmath', 'amsopn', 'amssymb', 'amstext', 'array',
  'etoolbox', 'hf-tikz', 'pgfplots', 'tikz-3dplot', 'tikz-cd', 'xparse',
  'circuitikz' // не из сборки: файлы берутся с TIKZ_EXTRA_BASE
]);
const TIKZ_PRELOADED_PKGS = new Set(['tikz', 'pgf', 'xcolor']);
// Пакеты шрифтов и кодировок (японский и т.п.): в браузере такой текст рисуется SVG-текстом
// (_tikzMaskText), поэтому без них рисунок не меняется — не пишем их в «недоступные пакеты»
const TIKZ_IGNORED_PKGS = new Set([
  'luatexja', 'luatexja-fontspec', 'luatexja-preset', 'fontspec', 'xeCJK', 'CJKutf8', 'CJK',
  'inputenc', 'fontenc', 'lmodern', 'otf', 'pxjahyper', 'bxcjkjatype'
]);
// Пакеты, которых нет в сборке TikZJax: их файлы воркер загружает отсюда (jsDelivr отдаёт GitHub с CORS)
const TIKZ_EXTRA_BASE = 'https://cdn.jsdelivr.net/gh/circuitikz/circuitikz@1.8.7/tex/';
const TIKZ_EXTRA_FILES = [
  'circuitikz.sty', 'pgfcirc.defines.tex', 'pgfcircutils.tex', 'pgfcircpath.tex', 'pgfcircshapes.tex',
  'pgfcircmonopoles.tex', 'pgfcircbipoles.tex', 'pgfcirctripoles.tex', 'pgfcircquadpoles.tex',
  'pgfcircmultipoles.tex', 'pgfcirclabel.tex', 'pgfcircvoltage.tex', 'pgfcirccurrent.tex', 'pgfcircflow.tex',
  'ctikzstyle-legacy.tex', 'ctikzstyle-romano.tex'
];

// Код воркера: run-tex.js из TikZJax, но запрос tex_files/<файл>.gz для файлов из TIKZ_EXTRA_FILES
// берёт файл с TIKZ_EXTRA_BASE и сжимает его в gzip (воркер ждёт сжатые файлы; его запасной путь
// для несжатых файлов сохраняет их строкой, и TeX потом не может их прочитать)
function _tikzWorkerUrl() {
  const src =
    `const files = new Set(${JSON.stringify(TIKZ_EXTRA_FILES)});\n` +
    `const base = ${JSON.stringify(TIKZ_EXTRA_BASE)};\n` +
    `const origFetch = self.fetch.bind(self);\n` +
    `self.fetch = async (u, ...a) => {\n` +
    `  const m = String(u && u.url ? u.url : u).match(/\\/tex_files\\/([^/]+)\\.gz$/);\n` +
    `  if (!m || !files.has(m[1])) return origFetch(u, ...a);\n` +
    `  const r = await origFetch(base + m[1]);\n` +
    `  return r.ok ? new Response(r.body.pipeThrough(new CompressionStream('gzip'))) : r;\n` +
    `};\n` +
    `importScripts(${JSON.stringify(TIKZJAX_BASE + '/run-tex.js')});\n`;
  return URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
}
const TIKZ_TOKEN = '\x02TKZ';
const TIKZ_END = '\x03';
const TIKZ_DEBOUNCE = 600;
const TIKZ_CACHE_MAX = 200;
let _tikzStore = [];
// ключ → готовый SVG (или { error }) — чтобы не компилировать заново при каждом нажатии клавиши
const _tikzSvgCache = new Map();
// ключ → узел с идущей компиляцией: переносится в новый предпросмотр, а не запускается заново
const _tikzLiveNodes = new Map();
let _tikzTimer = null;
let _tikzJaxPromise = null;

// geometry в сборке TikZJax нет. Его опции переводим в \setlength для размеров бумаги и
// текста, чтобы \textwidth и \linewidth в рисунках были такими же, как в настоящем документе
const GEOMETRY_PAPERS = {
  a0paper: ['841mm', '1189mm'], a1paper: ['594mm', '841mm'], a2paper: ['420mm', '594mm'],
  a3paper: ['297mm', '420mm'], a4paper: ['210mm', '297mm'], a5paper: ['148mm', '210mm'],
  a6paper: ['105mm', '148mm'], b4paper: ['250mm', '353mm'], b5paper: ['176mm', '250mm'],
  b6paper: ['125mm', '176mm'], letterpaper: ['8.5in', '11in'], legalpaper: ['8.5in', '14in'],
  executivepaper: ['7.25in', '10.5in']
};
// \geometry{…}, \newgeometry{…} (один уровень вложенных скобок: hmargin={1cm,2cm})
const GEOMETRY_CMD_RE = /\\(?:geometry|newgeometry)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g;
const GEOMETRY_OTHER_RE = /\\(?:restoregeometry|savegeometry\s*\{[^}]*\}|loadgeometry\s*\{[^}]*\})/g;

function _tikzAddGeometry(opts, optStr) {
  opts.geometry = opts.geometry ? `${opts.geometry},${optStr}` : optStr;
}

// Делит список опций по запятым верхнего уровня и снимает внешние скобки у значений
function _geometrySplit(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim().replace(/^\{([\s\S]*)\}$/, '$1').trim()).filter(Boolean);
}

// Опции geometry → строки преамбулы TeX. Размеры считает сам TeX (\dimexpr), поэтому
// годятся любые единицы и выражения вроде 0.1\paperwidth
function _geometryTex(optStr) {
  const v = {};
  let landscape = false;
  let paper = null;
  for (const item of _geometrySplit(optStr)) {
    const m = item.match(/^([A-Za-z][A-Za-z0-9]*)\s*(?:=\s*([\s\S]*))?$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2] === undefined ? null : m[2].trim().replace(/^\{([\s\S]*)\}$/, '$1').trim();
    const pair = () => {
      const p = _geometrySplit(val || '');
      return [p[0], p[1] ?? p[0]];
    };
    if (val === null) {
      if (key === 'landscape') landscape = true;
      else if (key === 'portrait') landscape = false;
      else if (GEOMETRY_PAPERS[key] || GEOMETRY_PAPERS[key + 'paper']) paper = key.replace(/(paper)?$/, 'paper');
      continue;
    }
    switch (key) {
      case 'landscape': landscape = val !== 'false'; break;
      case 'paper': case 'papername': paper = val.toLowerCase().replace(/(paper)?$/, 'paper'); break;
      case 'paperwidth': v.pw = val; break;
      case 'paperheight': v.ph = val; break;
      case 'papersize': [v.pw, v.ph] = pair(); break;
      case 'textwidth': case 'width': v.w = val; break;
      case 'textheight': case 'height': v.h = val; break;
      case 'text': case 'body': case 'total': [v.w, v.h] = pair(); break;
      case 'left': case 'lmargin': case 'inner': v.l = val; break;
      case 'right': case 'rmargin': case 'outer': v.r = val; break;
      case 'top': case 'tmargin': v.t = val; break;
      case 'bottom': case 'bmargin': v.b = val; break;
      case 'hmargin': [v.l, v.r] = pair(); break;
      case 'vmargin': [v.t, v.b] = pair(); break;
      // margin=A — все четыре поля; margin={A,B} — A слева и сверху, B справа и снизу
      case 'margin': [v.l, v.r] = pair(); [v.t, v.b] = pair(); break;
      case 'hscale': v.hs = val; break;
      case 'vscale': v.vs = val; break;
      case 'scale': [v.hs, v.vs] = pair(); break;
    }
  }
  let [pw, ph] = GEOMETRY_PAPERS[paper] || [];
  if (v.pw) pw = v.pw;
  if (v.ph) ph = v.ph;
  if (landscape) [pw, ph] = [ph, pw];
  // Ширина (высота) текста: явная → бумага минус оба поля → одно поле с двух сторон → scale (по умолчанию 0.7)
  const size = (total, len, a, b, scale) => {
    if (len) return len;
    if (a && b) return `\\dimexpr${total}-(${a})-(${b})\\relax`;
    if (a || b) return `\\dimexpr${total}-(${a || b})*2\\relax`;
    return `${scale || '0.7'}${total}`;
  };
  const lines = [];
  if (pw) lines.push(`\\setlength{\\paperwidth}{${pw}}`);
  if (ph) lines.push(`\\setlength{\\paperheight}{${ph}}`);
  lines.push(`\\setlength{\\textwidth}{${size('\\paperwidth', v.w, v.l, v.r, v.hs)}}`);
  lines.push(`\\setlength{\\textheight}{${size('\\paperheight', v.h, v.t, v.b, v.vs)}}`);
  lines.push('\\AtBeginDocument{\\setlength{\\linewidth}{\\textwidth}\\setlength{\\columnwidth}{\\textwidth}}');
  return lines;
}

// Разбирает строки преамбулы (\usepackage, \usetikzlibrary и т.п.) в общий объект параметров
function _tikzParsePreamble(text, opts, { cmds = true } = {}) {
  text.replace(/\\usetikzlibrary\s*\{([^}]*)\}/g, (_, list) => {
    list.split(',').map(s => s.trim()).filter(Boolean).forEach(l => opts.libs.add(l));
    return '';
  });
  text.replace(/\\usepackage\s*(?:\[([^\]]*)\])?\s*\{([^}]*)\}/g, (_, o, list) => {
    list.split(',').map(s => s.trim()).filter(Boolean).forEach(p => {
      if (TIKZ_PRELOADED_PKGS.has(p) || TIKZ_IGNORED_PKGS.has(p)) return;
      if (p === 'geometry') _tikzAddGeometry(opts, o || '');
      else if (TIKZ_SUPPORTED_PKGS.has(p)) opts.pkgs[p] = o || '';
      else opts.unsupported.add(p);
    });
    return '';
  });
  text.replace(GEOMETRY_CMD_RE, (_, o) => _tikzAddGeometry(opts, o));
  // Прочие команды преамбулы, которые влияют на рисунки (стили, цвета, макросы, функции pgfmath).
  // Команда может занимать несколько строк — берём строки, пока фигурные скобки не закроются
  if (!cmds) return opts;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (!TIKZ_PREAMBLE_CMD_RE.test(lines[i])) continue;
    let stmt = lines[i];
    let depth = _tikzBraceDepth(stmt);
    while (depth > 0 && i + 1 < lines.length) {
      stmt += '\n' + lines[++i];
      depth = _tikzBraceDepth(stmt);
    }
    stmt = stmt.trim();
    if (!opts.pre.includes(stmt)) opts.pre.push(stmt);
  }
  return opts;
}
const TIKZ_PREAMBLE_CMD_RE = new RegExp(
  '^[ \\t]*\\\\(?:' +
    [
      'pgfplotsset', 'tikzset', 'tikzstyle', 'definecolor', 'colorlet', 'usepgfplotslibrary',
      'tdplotsetmaincoords', 'newcommand', 'renewcommand', 'providecommand', 'def', 'edef',
      'gdef', 'xdef', 'let', 'pgfmathdeclarefunction', 'pgfmathsetmacro', 'pgfmathsetlengthmacro',
      'pgfmathtruncatemacro', 'pgfkeys', 'pgfdeclarelayer', 'pgfsetlayers', 'newlength',
      'setlength', 'newcounter', 'setcounter', 'DeclareMathOperator', 'NewDocumentCommand',
      'pgfplotscreateplotcyclelist', 'ctikzset',
      // \makeatletter … \makeatother вокруг определений с «@» (порядок строк сохраняется)
      'makeatletter', 'makeatother',
      // Объявления pgf: заливки, узоры, стрелки, фигуры, затухания
      'pgfdeclareradialshading', 'pgfdeclarehorizontalshading', 'pgfdeclareverticalshading',
      'pgfdeclarefunctionalshading', 'pgfdeclarepatternformonly', 'pgfdeclarepatterninherentlycolored',
      'pgfdeclarearrow', 'pgfdeclareshape', 'pgfdeclaredecoration', 'tikzfading'
    ].join('|') +
    ')(?![A-Za-z])'
);
// Глубина незакрытых { } (экранированные \{ \} не считаем)
function _tikzBraceDepth(s) {
  let d = 0;
  s.replace(/\\[{}]|[{}]/g, m => {
    if (m === '{') d++;
    else if (m === '}') d--;
    return m;
  });
  return d;
}

// TeX в TikZJax не умеет японский/китайский и символы вроде ℃ (нет шрифтов и inputenc).
// Такие куски заменяем прямоугольником той же ширины с «меткой» в цвете, а после
// компиляции ставим на его место SVG-текст. Перед меткой — крошечный прямоугольник
// в текущем цвете, чтобы узнать цвет текста.
// Символы Latin-1 (× ° ² ± µ é …) тоже заменяем: без inputenc TeX в TikZJax на них зависает
const TIKZ_TEXT_MACRO =
  '\\newcommand{\\zmdtext}[3]{\\rule{0.01pt}{0.01pt}\\textcolor[RGB]{3,#1,#2}{\\rule[-0.12em]{#3em}{1em}}}';
const TIKZ_NON_TEX_RE = /[^\u0000-\u007f]+/g;
const TIKZ_WIDE_RE =
  /[ᄀ-ᅟ℀-⅏⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/;
const TIKZ_TEXT_FONT =
  "'Noto Serif JP','Hiragino Mincho ProN','Yu Mincho','Noto Serif CJK JP',serif";

// Заменяет недоступные для TeX символы на метки; строки сохраняет в texts
function _tikzMaskText(str, texts) {
  return str.replace(TIKZ_NON_TEX_RE, run => {
    const i = texts.length;
    texts.push(run);
    let w = 0;
    for (const ch of run) w += TIKZ_WIDE_RE.test(ch) ? 1 : 0.6;
    return `\\zmdtext{${200 + (i >> 8)}}{${i & 255}}{${w.toFixed(2)}}`;
  });
}

function _tikzRgb(fill) {
  if (!fill) return null;
  let m = fill.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (m) return m.slice(1).map(h => parseInt(h, 16));
  m = fill.match(/^rgb\(\s*([\d.]+)(%?)\s*,\s*([\d.]+)%?\s*,\s*([\d.]+)%?\s*\)$/i);
  if (!m) return null;
  const k = m[2] ? 2.55 : 1;
  return [m[1], m[3], m[4]].map(v => Math.round(parseFloat(v) * k));
}

// Ставит на место меток настоящий текст (тот же размер, позиция и цвет)
function _tikzApplyText(svg, texts) {
  if (!texts || !texts.length) return;
  const rects = Array.from(svg.querySelectorAll('rect'));
  rects.forEach((r, k) => {
    const c = _tikzRgb(r.getAttribute('fill'));
    if (!c || c[0] !== 3 || c[1] < 200) return;
    const str = texts[(c[1] - 200) * 256 + c[2]];
    if (str == null) return;
    let color = '#000';
    const probe = rects[k - 1];
    if (probe && parseFloat(probe.getAttribute('width')) < 0.1 && parseFloat(probe.getAttribute('height')) < 0.1) {
      color = probe.getAttribute('fill') || color;
      probe.remove();
    }
    const x = parseFloat(r.getAttribute('x'));
    const y = parseFloat(r.getAttribute('y'));
    const w = parseFloat(r.getAttribute('width'));
    const h = parseFloat(r.getAttribute('height'));
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('x', x);
    t.setAttribute('y', y + h * 0.88);
    t.setAttribute('font-size', h);
    t.setAttribute('textLength', w);
    t.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    t.setAttribute('fill', color);
    t.setAttribute('font-family', TIKZ_TEXT_FONT);
    if (r.getAttribute('transform')) t.setAttribute('transform', r.getAttribute('transform'));
    t.textContent = str;
    r.replaceWith(t);
  });
}

// Библиотека TikZ и признак её использования в коде рисунка: подключаем автоматически
const TIKZ_AUTO_LIBS = [
  ['decorations.pathreplacing', /\bdecoration\s*=\s*\{?[^}\]]*\b(?:brace|ticks|border|waves|show path construction)\b/],
  ['decorations.pathmorphing', /\bdecoration\s*=\s*\{?[^}\]]*\b(?:zigzag|saw|random steps|bent|snake|coil|bumps)\b/],
  ['decorations.markings', /\bmark\s*=\s*(?:at position|between positions)\b/],
  ['arrows.meta', /[-<>=,{[]\s*\{?\s*(?:Stealth|Latex|Triangle|Kite|Straight Barb|Hooks|Rays)\b/],
  ['positioning', /\b(?:above|below|left|right)(?:\s+(?:left|right))?\s*=\s*[^,\]=]*?\bof\b/],
  ['calc', /\(\s*\$/],
  ['shapes.geometric', /\b(?:ellipse|diamond|trapezium|regular polygon|star|cylinder|isosceles triangle|semicircle|circular sector|dart)\b/],
  ['shapes.misc', /\b(?:rounded rectangle|cross out|strike out|chamfered rectangle)\b/],
  ['shapes.multipart', /\b(?:rectangle split|circle split)\b/],
  ['shapes.arrows', /\b(?:single arrow|double arrow)\b/],
  ['shapes.callouts', /\b(?:rectangle|ellipse|cloud) callout\b/],
  ['shapes.symbols', /\b(?:cloud|starburst|signal|tape|magnifying glass)\b\s*[,\]]/],
  ['patterns', /\bpattern\s*=/],
  ['fit', /\bfit\s*=/],
  ['backgrounds', /\bon background layer\b|\bshow background\w*/],
  ['intersections', /\bname (?:path|intersections)\b/],
  ['matrix', /\bmatrix of (?:math )?nodes\b/],
  ['shadows', /\b(?:drop|circular|copy) shadow\b/],
  ['through', /\bcircle through\b/],
  ['angles', /\{\s*(?:right\s+)?angle\s*=/],
  ['quotes', /\bpic\s*\[[^\]]*"/],
  ['3d', /\bcanvas is\b/],
  ['fadings', /\bpath fading\b/],
  ['mindmap', /\bmindmap\b/]
];

function _tikzEmptyOpts() {
  return { libs: new Set(), pkgs: {}, pre: [], unsupported: new Set(), geometry: null };
}

// Регистрирует один рисунок и возвращает токен-заглушку для Markdown
function _tikzPush(code, docOpts) {
  const opts = _tikzEmptyOpts();
  docOpts.libs.forEach(l => opts.libs.add(l));
  Object.assign(opts.pkgs, docOpts.pkgs);
  opts.pre.push(...docOpts.pre);
  docOpts.unsupported.forEach(p => opts.unsupported.add(p));
  opts.geometry = docOpts.geometry;

  let body = code.trim();
  // Блок — целый LaTeX-документ (\documentclass … \begin{document} … \end{document}): его преамбулу
  // разбираем как у документа, а рисуем только содержимое document (TikZJax сам оборачивает его в документ)
  const docBegin = body.search(/\\begin\s*\{document\}/);
  if (docBegin >= 0) {
    _tikzParsePreamble(body.slice(0, docBegin).replace(/(?<!\\)%[^\n]*/g, ''), opts);
    body = body
      .slice(docBegin)
      .replace(/^\\begin\s*\{document\}/, '')
      .replace(/\\end\s*\{document\}[\s\S]*$/, '')
      .trim();
  }
  // Всё, что стоит до первого \begin{...}, — это преамбула самого блока
  const firstEnv = body.search(/\\begin\s*\{/);
  if (firstEnv > 0) {
    const head = body.slice(0, firstEnv);
    // Остальные строки блока идут в преамбулу целиком (одним куском: многострочные \tikzset{…}
    // не разрываются и не теряют повторяющиеся строки вроде «}»)
    _tikzParsePreamble(head, opts, { cmds: false });
    const rest = head
      .replace(/\\usetikzlibrary\s*\{[^}]*\}/g, '')
      .replace(/\\usepackage\s*(?:\[[^\]]*\])?\s*\{[^}]*\}/g, '')
      .replace(GEOMETRY_CMD_RE, '')
      .replace(GEOMETRY_OTHER_RE, '')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .join('\n');
    if (rest && !opts.pre.includes(rest)) opts.pre.push(rest);
    body = body.slice(firstEnv);
  }
  if (opts.geometry !== null) opts.pre.unshift(..._geometryTex(opts.geometry));
  // Голые команды без окружения оборачиваем в tikzpicture
  if (!/\\begin\s*\{/.test(body)) body = `\\begin{tikzpicture}\n${body}\n\\end{tikzpicture}`;
  // Пакеты, без которых окружение не скомпилируется
  if (/\\begin\s*\{tikzcd\}/.test(body)) opts.pkgs['tikz-cd'] ??= '';
  if (/\\begin\s*\{(?:axis|semilogxaxis|semilogyaxis|loglogaxis|polaraxis)\}|\\addplot/.test(body))
    opts.pkgs.pgfplots ??= '';
  if (/\\tdplot/.test(body)) opts.pkgs['tikz-3dplot'] ??= '';
  if (/\\begin\s*\{circuitikz\}/.test(body)) opts.pkgs.circuitikz ??= '';
  // Библиотеки, которые часто забывают подключить (decoration={brace} без decorations.pathreplacing и т.п.)
  const usedIn = body + '\n' + opts.pre.join('\n');
  TIKZ_AUTO_LIBS.forEach(([lib, re]) => {
    if (re.test(usedIn)) opts.libs.add(lib);
  });

  const texts = [];
  body = _tikzMaskText(body, texts);
  let pre = opts.pre.map(l => _tikzMaskText(l, texts));
  if (texts.length) pre = [TIKZ_TEXT_MACRO, ...pre];

  _tikzStore.push({
    src: body,
    libs: [...opts.libs].sort().join(','),
    pkgs: opts.pkgs,
    pre: pre.join('\n'),
    texts,
    unsupported: [...opts.unsupported]
  });
  return `\n\n${TIKZ_TOKEN}${_tikzStore.length - 1}${TIKZ_END}\n\n`;
}

// Блок с несколькими LaTeX-документами подряд (\documentclass … \end{document} ×N) делим на
// отдельные документы: иначе _tikzPush рисует только первый, а всё после \end{document} отбрасывает
function _tikzSplitDocs(code) {
  if ((code.match(/\\begin\s*\{document\}/g) || []).length < 2) return [code];
  const docs = [];
  let rest = code;
  let m;
  while ((m = /\\end\s*\{document\}/.exec(rest))) {
    docs.push(rest.slice(0, m.index + m[0].length));
    rest = rest.slice(m.index + m[0].length);
  }
  // Хвост без \begin{document} (комментарии, пустые строки) и раньше не рисовался
  if (/\\begin\s*\{document\}/.test(rest)) docs.push(rest);
  return docs;
}

// Окружения вёрстки, на которых TeX в TikZJax не компилируется (center, \section и т.п.).
// Рисунку они не нужны: выравнивание по центру делает сам предпросмотр
const TIKZ_LAYOUT_RE = new RegExp(
  '\\\\(?:begin|end)\\s*\\{(?:center|flushleft|flushright)\\}' +
    '|\\\\(?:centering|noindent|newpage|clearpage|pagebreak|bigskip|medskip|smallskip|vfill)(?![A-Za-z])',
  'g'
);
const TIKZ_HEADING_RE = /\\(?:section|subsection|subsubsection|paragraph)\*?\s*(?:\[[^\]]*\])?\s*\{/g;

// Заголовок LaTeX → строка Markdown (жирный текст)
function _tikzHeadingMd(tex) {
  const text = tex
    .replace(/\\\\/g, ' ')
    .replace(/---?/g, m => (m.length === 3 ? '—' : '–'))
    .replace(/~/g, ' ')
    .replace(/\\[A-Za-z]+\*?\s*/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text ? `\n\n**${text.replace(/([\\*_[\]<>#`])/g, '\\$1')}**\n\n` : '';
}

// Тело LaTeX-документа: убирает окружения вёрстки и делит его по заголовкам (\section*{…}).
// Каждый кусок с рисунком компилируется отдельно (с той же преамбулой), заголовки идут в Markdown
function _tikzSplitBody(doc) {
  const begin = /\\begin\s*\{document\}/.exec(doc);
  if (!begin) return [{ code: doc }];
  const pre = doc.slice(0, begin.index);
  const body = doc
    .slice(begin.index + begin[0].length)
    .replace(/\\end\s*\{document\}[\s\S]*$/, '')
    .replace(TIKZ_LAYOUT_RE, '');
  const parts = [];
  const pushCode = s => {
    if (/\\begin\s*\{|\\(?:draw|node|fill|path)\b/.test(s.replace(/(?<!\\)%[^\n]*/g, '')))
      parts.push({ code: `${pre}\\begin{document}\n${s.trim()}\n\\end{document}` });
  };
  let last = 0;
  let m;
  TIKZ_HEADING_RE.lastIndex = 0;
  while ((m = TIKZ_HEADING_RE.exec(body))) {
    // Заголовок закомментирован — пропускаем
    const lineStart = body.lastIndexOf('\n', m.index) + 1;
    if (/(?<!\\)%/.test(body.slice(lineStart, m.index))) continue;
    // Текст заголовка до парной закрывающей скобки
    let depth = 1;
    let i = m.index + m[0].length;
    for (; i < body.length && depth; i++) {
      if (body[i] === '\\') i++;
      else if (body[i] === '{') depth++;
      else if (body[i] === '}') depth--;
    }
    pushCode(body.slice(last, m.index));
    parts.push({ md: _tikzHeadingMd(body.slice(m.index + m[0].length, i - 1)) });
    last = i;
    TIKZ_HEADING_RE.lastIndex = i;
  }
  pushCode(body.slice(last));
  return parts.length ? parts : [{ code: doc }];
}

function _protectTikz(v) {
  const blockRe = _diagramBlockRe('tikz');
  return v.replace(blockRe, (_, fence, lang, code) =>
    _tikzSplitDocs(_restoreCode(code))
      .flatMap(_tikzSplitBody)
      .map(p => (p.md !== undefined ? p.md : _tikzPush(p.code, _tikzEmptyOpts())))
      .join('')
  );
}

// Заменяет токены на контейнеры рисунков (сам SVG вставляет _mountTikz)
function _restoreTikz(html) {
  const re = new RegExp(`(?:<p>)?\\x02TKZ(\\d+)\\x03(?:</p>)?`, 'g');
  return html.replace(re, (_, i) => {
    const item = _tikzStore[parseInt(i)];
    if (!item) return '';
    const key = JSON.stringify([item.src, item.libs, item.pkgs, item.pre, item.texts]);
    return `<div class="tikz-wrap" data-tikz-idx="${i}" data-tikz-key="${_mmdEsc(key).replace(/"/g, '&quot;')}"></div>`;
  });
}

function _tikzCachePut(key, value) {
  _tikzSvgCache.delete(key);
  _tikzSvgCache.set(key, value);
  if (_tikzSvgCache.size > TIKZ_CACHE_MAX) _tikzSvgCache.delete(_tikzSvgCache.keys().next().value);
}

function _tikzShowError(wrap, item, kind) {
  const div = document.createElement('div');
  div.className = 'mermaid-error tikz-error';
  // Вид ошибки и пакеты сохраняются, чтобы при смене языка пересобрать текст (_refreshTikzErrors)
  div.dataset.kind = kind;
  div.dataset.pkgs = kind !== 'load' && item && item.unsupported.length ? item.unsupported.join(', ') : '';
  div.innerHTML = ZI.warn + '<span class="zi-txt"></span>';
  div.lastChild.textContent = _tikzErrorText(div.dataset.kind, div.dataset.pkgs);
  wrap.replaceChildren(div);
}
function _tikzErrorText(kind, pkgs) {
  let msg = tr(kind === 'load' ? 'tikzLoadError' : 'tikzCompileError');
  if (pkgs) msg += '\n' + tr('tikzUnsupportedPkgs').replace('{pkgs}', pkgs);
  return msg;
}
function _refreshTikzErrors() {
  document.querySelectorAll('#mo .tikz-error[data-kind]').forEach(div => {
    const txt = div.querySelector('.zi-txt') || div;
    txt.textContent = _tikzErrorText(div.dataset.kind, div.dataset.pkgs);
  });
}

// Загружает TikZJax (≈6 МБ при первом использовании, дальше — из кэша браузера/Service Worker)
function _ensureTikzJax() {
  if (_tikzJaxPromise) return _tikzJaxPromise;
  _tikzJaxPromise = new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = TIKZJAX_BASE + '/fonts.css';
    document.head.appendChild(link);
    // Воркер TikZJax создаётся при выполнении tikzjax.js: на это время подменяем Worker,
    // чтобы в воркере файлы пакетов, которых нет в сборке, брались с TIKZ_EXTRA_BASE
    const OrigWorker = window.Worker;
    window.Worker = class extends OrigWorker {
      constructor(url, opts) {
        super(_tikzWorkerUrl(), opts);
      }
    };
    const restore = () => {
      window.Worker = OrigWorker;
    };
    const s = document.createElement('script');
    s.src = TIKZJAX_BASE + '/tikzjax.js';
    s.onload = () => {
      restore();
      resolve();
    };
    s.onerror = () => {
      restore();
      _tikzJaxPromise = null; // при следующей отрисовке попробуем снова
      s.remove();
      reject(new Error('TikZJax load failed'));
    };
    document.head.appendChild(s);
  });
  return _tikzJaxPromise;
}

// Вставляет готовые SVG из кэша сразу, а новые рисунки отправляет в TikZJax с задержкой
function _mountTikz() {
  const wraps = Array.from(mo.querySelectorAll('.tikz-wrap'));
  const present = new Set();
  let needCompile = false;
  wraps.forEach(wrap => {
    const key = wrap.dataset.tikzKey;
    present.add(key);
    const cached = _tikzSvgCache.get(key);
    if (cached) {
      if (cached.error) _tikzShowError(wrap, _tikzStore[wrap.dataset.tikzIdx], cached.error);
      else wrap.innerHTML = cached.svg;
      return;
    }
    const live = _tikzLiveNodes.get(key);
    if (live) wrap.appendChild(live);
    else needCompile = true;
  });
  // Компиляции рисунков, которых больше нет в тексте, не переносим
  for (const key of _tikzLiveNodes.keys()) if (!present.has(key)) _tikzLiveNodes.delete(key);
  if (wraps.length) _ensureTikzJax().catch(() => {});
  clearTimeout(_tikzTimer);
  if (needCompile) _tikzTimer = setTimeout(_compileTikz, TIKZ_DEBOUNCE);
}

async function _compileTikz() {
  const wraps = Array.from(mo.querySelectorAll('.tikz-wrap')).filter(
    w => !w.firstChild && !_tikzSvgCache.has(w.dataset.tikzKey)
  );
  if (!wraps.length) return;
  try {
    await _ensureTikzJax();
  } catch (_) {
    wraps.forEach(w => w.isConnected && _tikzShowError(w, null, 'load'));
    return;
  }
  wraps.forEach(wrap => {
    if (!wrap.isConnected || wrap.firstChild) return;
    const key = wrap.dataset.tikzKey;
    if (_tikzLiveNodes.has(key)) {
      wrap.appendChild(_tikzLiveNodes.get(key));
      return;
    }
    const item = _tikzStore[wrap.dataset.tikzIdx];
    const inner = document.createElement('div');
    inner.className = 'tikz-inner';
    const s = document.createElement('script');
    s.type = 'text/tikz';
    if (item.libs) s.dataset.tikzLibraries = item.libs;
    if (Object.keys(item.pkgs).length) s.dataset.texPackages = JSON.stringify(item.pkgs);
    if (item.pre) s.dataset.addToPreamble = item.pre;
    s.textContent = item.src;
    inner.appendChild(s);
    _tikzLiveNodes.set(key, inner);
    wrap.appendChild(inner);
  });
}

// TikZJax сообщает о готовом SVG событием; при ошибке он вставляет <img> на invalid.site
document.addEventListener('tikzjax-load-finished', e => {
  const svg = e.target;
  const wrap = svg.closest && svg.closest('.tikz-wrap');
  if (!wrap) return;
  const key = wrap.dataset.tikzKey;
  _tikzApplyText(svg, JSON.parse(key)[4]);
  _tikzCachePut(key, { svg: svg.outerHTML });
  _tikzLiveNodes.delete(key);
  // Готовый рисунок меняет высоту и может сдвинуть страницы: пересчитываем их
  // (заодно обновляется печатный предпросмотр)
  schedulePdfPageCount();
});
new MutationObserver(records => {
  for (const r of records) {
    for (const n of r.addedNodes) {
      if (n.nodeName !== 'IMG' || !/invalid\.site/.test(n.getAttribute('src') || '')) continue;
      const wrap = n.closest('.tikz-wrap');
      if (!wrap) continue;
      const key = wrap.dataset.tikzKey;
      _tikzCachePut(key, { error: 'compile' });
      _tikzLiveNodes.delete(key);
      _tikzShowError(wrap, _tikzStore[wrap.dataset.tikzIdx], 'compile');
      schedulePdfPageCount();
    }
  }
}).observe(mo, { childList: true, subtree: true });

// Обрабатывает пользовательские атрибуты изображений {width=...height=...}
function _figureLabel(n, alt) {
  return alt ? `${n}. ${alt}` : `${n}.`;
}

// Знаки, которые в значении атрибута или в коде подписи заменяются числовыми ссылками. Кавычки и
// «<>» не дают выйти из атрибута; «$», «\», «`», «{}» и «|» — чтобы следующие шаги (формулы,
// :::table) не нашли их внутри тега и не вставили туда разметку
function _entityEscape(s) {
  return s.replace(/["<>$\\`{}|]/g, c => '&#' + c.charCodeAt(0) + ';');
}

// Значение атрибута из текста документа. Код сначала возвращается на место: иначе после проверки
// _restoreCode вставил бы в тег его кавычки как есть. Токены остальных шагов в атрибуте не нужны
function _imageAttrValue(s) {
  return _entityEscape(
    _restoreCode(s)
      .replace(/\x02[^\x03]*\x03/g, '')
      .replace(/\s*\n\s*/g, ' ')
  );
}

// Подпись под картинкой: формулы $…$ в ней рисуются как раньше, инлайн-код — элементом <code>
function _imageCaption(text) {
  return text
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(CODE_TOKEN_RE, (_, i) => {
      const code = (_codeStore[+i] ?? '').replace(/^`+ ?| ?`+$/g, '');
      return '<code>' + _entityEscape(code.replace(/&/g, '&amp;')) + '</code>';
    });
}

function _processImageAttrs(v) {
  let figN = 0;
  return v.replace(/!\[([^\]]*)\]\(([^)]+)\)\{([^}]+)\}/g, (_, alt, src, attrs) => {
    const styleProps = [];
    let hasWidth = false;
    attrs
      .split(/[,;\s]+/)
      .filter(Boolean)
      .forEach(a => {
        const m = a.trim().match(/^(width|height)\s*=\s*"?([^"]+?)"?$/i);
        if (!m) return;
        let val = m[2].trim();
        if (/^\d+(\.\d+)?$/.test(val)) val += 'px';
        styleProps.push(`${m[1].toLowerCase()}:${val}`);
        if (m[1].toLowerCase() === 'width') hasWidth = true;
      });
    if (hasWidth) styleProps.push('max-width:none');
    const styleAttr = styleProps.length ? ` style="${styleProps.join(';')}"` : '';
    figN++;
    const caption = _imageCaption(_figureLabel(figN, alt));
    // «адрес "заголовок"» — заголовок идёт в отдельный атрибут
    const titled = /^\s*(\S[\s\S]*?)\s+(?:"([^"]*)"|'([^']*)')\s*$/.exec(src);
    const url = (titled ? titled[1] : src).trim();
    const titleAttr = titled ? ` title="${_imageAttrValue(titled[2] ?? titled[3])}"` : '';
    return `<figure class="md-figure"><img src="${_imageAttrValue(url)}" alt="${_imageAttrValue(alt)}"${titleAttr}${styleAttr}><figcaption>${caption}</figcaption></figure>`;
  });
}

// Строка ручного разрыва страницы (как в LaTeX/Pandoc): \newpage или \pagebreak
const PAGEBREAK_LINE_RE = /^ {0,3}\\(?:newpage|pagebreak)[ \t]*$/gm;

// Главная функция рендеринга: Markdown -> HTML предпросмотр (ядро приложения)
function render(v) {
  const raw = v;
  _tikzStore = [];
  v = _rdFrontMatter(v);
  // Код прячем первым: внутри него ничего не рендерится (только подсветка и diff)
  v = _protectCode(v);
  // LaTeX-документы, Mermaid и TikZ вынимаем до экранирования HTML: в их коде бывают «<» и «>»
  v = _protectMermaid(v);
  v = _protectTikz(v);
  // Ручной разрыв страницы: \newpage (или \pagebreak) в отдельной строке — свой блок
  v = v.replace(PAGEBREAK_LINE_RE, '\n\x02PGB\x03\n');
  v = _rdFootnotes(v);
  if (!appSettings.htmlRendering) {
    // Код спрятан в токены, поэтому экранировать можно весь оставшийся текст
    v = escapeHtmlTags(v);
  }
  if (!v.trim()) {
    emp.style.display = 'flex';
    mo.style.display = 'none';
  } else {
    emp.style.display = 'none';
    mo.style.display = 'block';
    const hasMmd = _mmdStore.length > 0;
    const vv = _processCustomTables(_processImageAttrs(_rdEmoji(v)));
    // Код возвращается на место только перед marked: его разбирает (и экранирует) сам marked
    const _html = marked.parse(_restoreCode(_protectEscapes(_protectLatex(vv))));
    mo.innerHTML = _rdRestore(_restoreMermaid(_restoreTikz(_restoreEscapes(_restoreLatex(_html)))));
    if (_rdFn) mo.insertAdjacentHTML('beforeend', _rdFootnoteSection());
    _rdPost(mo);
    if (hasMmd && typeof mermaid !== 'undefined') {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const nodes = Array.from(mo.querySelectorAll('.mermaid'));
          (async () => {
            for (let idx = 0; idx < nodes.length; idx++) {
              const node = nodes[idx];
              node.id =
                'mmd-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).slice(2, 7);
              if (!node.dataset.src) node.dataset.src = node.textContent;
              try {
                await _mmdNextMs();
                await mermaid.run({ nodes: [node], suppressErrors: true });
                // Mermaid нарисовал свою картинку ошибки («бомбу») — заменяем её карточкой Złoty MD
                if (node.querySelector('svg[aria-roledescription="error"]')) {
                  await _mmdShowError(node);
                  continue;
                }
                node.querySelectorAll('svg').forEach(svg => {
                  _mmdFitViewBox(svg);
                  const vb = svg.getAttribute('viewBox');
                  if (!vb) return;
                  const parts = vb.trim().split(/\s+/);
                  const vw = parseFloat(parts[2]);
                  const vh = parseFloat(parts[3]);
                  if (!(vw > 0 && vh > 0)) return;
                  const curH = parseFloat(svg.getAttribute('height') || '0');
                  if (!curH) {
                    svg.setAttribute('height', vh);
                    if (!parseFloat(svg.getAttribute('width') || '0')) {
                      svg.setAttribute('width', vw);
                    }
                  }
                });
              } catch (_) {
                const wrap = node.closest('.mermaid-wrap');
                if (wrap && !wrap.querySelector('svg:not([aria-roledescription="error"])')) {
                  await _mmdShowError(node);
                }
              }
            }
          })();
        });
      });
    }
    _mountTikz();
    highlightCodeBlocks(mo);
    addCopyBtns();
  }
  // Статистика — по исходному тексту (а не по тексту с токенами и экранированием)
  cc.textContent = raw.length.toLocaleString();
  wc.textContent = (raw.trim() ? raw.trim().split(/\s+/).length : 0).toLocaleString();
  lc.textContent = raw.split('\n').length.toLocaleString();
  schedulePdfPageCount();
}

ed.addEventListener('input', () => render(ed.value));
_rdBindPreview();
ed.addEventListener('keydown', e => {
  if (e.key === 'Tab') {
    if (docReadOnly) return;
    e.preventDefault();
    const s = ed.selectionStart,
      en = ed.selectionEnd;
    ed.value = ed.value.slice(0, s) + '  ' + ed.value.slice(en);
    ed.selectionStart = ed.selectionEnd = s + 2;
    render(ed.value);
  }
});
const gs = () => ({
  s: ed.selectionStart,
  e: ed.selectionEnd,
  t: ed.value.slice(ed.selectionStart, ed.selectionEnd)
});
// Оборачивает выделенный текст в редакторе указанными до/после подстроками
function wr(b, a) {
  if (_roGuard()) return;
  const dt = LANGS[currentLang]?.defaultText || 'text';
  const { s, e, t } = gs(),
    r = b + (t || dt) + a;
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + b.length;
  ed.selectionEnd = s + b.length + (t || dt).length;
  ed.focus();
  render(ed.value);
}
// Вставляет фрагмент текста в текущую позицию курсора
function ins(p, sf) {
  if (_roGuard()) return;
  const { s, e, t } = gs(),
    r = p + (t || '') + sf;
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = ed.selectionEnd = s + p.length + (t ? t.length : 0) + sf.length;
  ed.focus();
  render(ed.value);
}
// Вставляет ручной разрыв страницы (\newpage) отдельной строкой
function iPageBreak() {
  if (_roGuard()) return;
  const { s, e } = gs();
  const before = ed.value.slice(0, s);
  const after = ed.value.slice(e);
  const pre = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const post = after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const r = pre + '\\newpage' + post;
  ed.value = before + r + after;
  ed.selectionStart = ed.selectionEnd = s + r.length;
  ed.focus();
  render(ed.value);
}
// Вставляет шаблон ссылки [текст](url)
function iLink() {
  if (_roGuard()) return;
  const dl = LANGS[currentLang]?.defaultLink || 'link';
  const { s, e, t } = gs(),
    l = t || dl,
    u = 'https://example.com',
    r = `[${l}](${u})`;
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + l.length + 3;
  ed.selectionEnd = s + l.length + 3 + u.length;
  ed.focus();
  render(ed.value);
}
// Вставляет шаблон изображения с атрибутом размера
function iImg() {
  if (_roGuard()) return;
  const da = LANGS[currentLang]?.defaultImgAlt || 'alt';
  const { s, e, t } = gs();
  const snip = `![${t || da}](https://example.com/img.png){width=300px}`;
  ed.value = ed.value.slice(0, s) + snip + ed.value.slice(e);
  ed.selectionStart = ed.selectionEnd = s + snip.length;
  ed.focus();
  render(ed.value);
}
// Вставляет инлайн-формулу LaTeX
function iLatexInline() {
  if (_roGuard()) return;
  const { s, e, t } = gs(),
    m = t || 'x^2';
  const r = `$${m}$`;
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + 1;
  ed.selectionEnd = s + 1 + m.length;
  ed.focus();
  render(ed.value);
}
// Вставляет блочную формулу LaTeX
function iLatexBlock() {
  if (_roGuard()) return;
  const { s, e, t } = gs(),
    m = t || '\\int_0^\\infty f(x)\\,dx';
  const r = `$$\n${m}\n$$`;
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + 3;
  ed.selectionEnd = s + 3 + m.length;
  ed.focus();
  render(ed.value);
}
// Вставляет шаблон diff-блока
async function iDiff() {
  if (_roGuard()) return;
  const t0 = LANGS[currentLang] || LANGS['en'];
  // Выделение запоминаем до открытия окна
  const { s, e, t } = gs();
  const lang = await showPromptModal(
    t0.diffPrompt || 'Enter language name (leave blank for plain diff):',
    { placeholder: 'javascript', suggestions: Array.from(new Set(Object.keys(LANG_NAMES))).sort() },
    { title: t0.ttDiff, ok: t0.dlgInsert }
  );
  if (lang === null) return; // «Отмена» — ничего не вставляем
  const fence = lang.trim() ? `diff_${lang.trim().replace(/\s+/g, '_')}` : 'diff';
  const body = t || t0.diffDefault || '- removed line\n+ added line';
  const r = `\`\`\`${fence}\n${body}\n\`\`\``;
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + fence.length + 4;
  ed.selectionEnd = s + fence.length + 4 + body.length;
  ed.focus();
  render(ed.value);
}
// Вставляет шаблон Mermaid-диаграммы
function iMermaid() {
  if (_roGuard()) return;
  const { s, e, t } = gs();
  const body = t || 'flowchart LR\n  A[Start] --> B[End]';
  const head = '```mermaid\n';
  const r = head + body + '\n```';
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + head.length;
  ed.selectionEnd = s + head.length + body.length;
  ed.focus();
  render(ed.value);
}
// Шаблон рисунка TikZ по умолчанию: единичная окружность с углом θ, cos θ и sin θ.
// Только ASCII и математические символы: TeX компилирует их без подмены текста
const TIKZ_DEFAULT = [
  '\\begin{tikzpicture}[scale=2, >=stealth, line cap=round, line join=round]',
  '  \\draw[gray!15, very thin, step=0.25] (-1.25,-1.25) grid (1.25,1.25);',
  '  \\draw[->, gray!60!black] (-1.4,0) -- (1.5,0) node[right] {$x$};',
  '  \\draw[->, gray!60!black] (0,-1.4) -- (0,1.5) node[above] {$y$};',
  '  \\fill[orange!15] (0,0) -- (0.35,0) arc[start angle=0, end angle=40, radius=0.35] -- cycle;',
  '  \\draw[orange!80!black] (0.35,0) arc[start angle=0, end angle=40, radius=0.35];',
  '  \\node[orange!80!black] at (20:0.5) {$\\theta$};',
  '  \\draw[very thick, blue!70!black] (0,0) circle (1);',
  '  \\draw[gray!60!black] (40:1 |- 0,0) ++(-0.08,0) |- ++(0.08,0.08);',
  '  \\draw[very thick, teal!70!black] (0,0) -- (40:1 |- 0,0) node[midway, below] {$\\cos\\theta$};',
  '  \\draw[very thick, red!70!black] (40:1 |- 0,0) -- (40:1) node[midway, right, fill=white, inner sep=2pt] {$\\sin\\theta$};',
  '  \\draw[thick] (0,0) -- (40:1) node[midway, above left] {$1$};',
  '  \\fill (40:1) circle (0.035) node[above right] {$P$};',
  '  \\node[below left, gray!60!black] at (0,0) {$O$};',
  '\\end{tikzpicture}'
].join('\n');
// Вставляет шаблон рисунка TikZ
function iTikz() {
  if (_roGuard()) return;
  const { s, e, t } = gs();
  const body = t || TIKZ_DEFAULT;
  const head = '```tikz\n';
  const r = head + body + '\n```';
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + head.length;
  ed.selectionEnd = s + head.length + body.length;
  ed.focus();
  render(ed.value);
}
// Вставляет блок-выноску GitHub (> [!NOTE]); выделенные строки становятся её текстом.
// Тип (NOTE, TIP, IMPORTANT, WARNING, CAUTION) выделяется, чтобы его можно было сразу заменить
function iAlert() {
  if (_roGuard()) return;
  const dt = LANGS[currentLang]?.defaultText || 'text';
  const { s, e, t } = gs();
  const pre = s > 0 && ed.value[s - 1] !== '\n' ? '\n\n' : '';
  const body = (t || dt)
    .split('\n')
    .map(l => '> ' + l)
    .join('\n');
  const head = '> [!';
  const r = `${pre}${head}NOTE]\n${body}\n`;
  ed.value = ed.value.slice(0, s) + r + ed.value.slice(e);
  ed.selectionStart = s + pre.length + head.length;
  ed.selectionEnd = ed.selectionStart + 'NOTE'.length;
  ed.focus();
  render(ed.value);
}
// Вставляет ссылку на сноску [^n] у курсора и её определение в конец документа
function iFootnote() {
  if (_roGuard()) return;
  const dt = LANGS[currentLang]?.defaultText || 'text';
  const { s, e, t } = gs();
  let n = 0;
  ed.value.replace(/\[\^(\d+)\]/g, (_, d) => {
    n = Math.max(n, +d);
    return _;
  });
  n += 1;
  const ref = `${t}[^${n}]`;
  let v = ed.value.slice(0, s) + ref + ed.value.slice(e);
  v = v.replace(/\s*$/, '');
  const defHead = `\n\n[^${n}]: `;
  v += defHead + dt + '\n';
  ed.value = v;
  // Курсор — на текст определения сноски, чтобы его сразу можно было вписать
  ed.selectionStart = v.length - 1 - dt.length;
  ed.selectionEnd = v.length - 1;
  ed.focus();
  ed.scrollTop = ed.scrollHeight;
  render(ed.value);
}
// Вставляет блок метаданных (front matter) в начало документа; если он уже есть — выделяет его
function iFrontMatter() {
  if (_roGuard()) return;
  const m = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(ed.value);
  if (m) {
    ed.selectionStart = 4;
    ed.selectionEnd = 4 + m[1].length;
    ed.focus();
    return;
  }
  const dt = LANGS[currentLang]?.defaultText || 'text';
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const head = '---\ntitle: ';
  const r = `${head}${dt}\ndate: ${date}\n---\n\n`;
  ed.value = r + ed.value;
  ed.selectionStart = head.length;
  ed.selectionEnd = head.length + dt.length;
  ed.focus();
  render(ed.value);
}
// Переключает вкладки редактор/превью на мобильных экранах
function mTab(tab, btn) {
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
  document.getElementById('eP').classList.toggle('v', tab === 'e');
  document.getElementById('pP').classList.toggle('v', tab === 'p');
}

const rz = document.getElementById('rz'),
  eP = document.getElementById('eP');
let drag = false,
  sx,
  sw;
// Ширина разделителя берётся из CSS (раньше было зашито 5px)
function _rzWidth() {
  return rz.offsetWidth || 0;
}
function _aiPanelReservedWidth() {
  const ai = document.getElementById('aiPanel');
  return ai && ai.classList.contains('open') ? ai.getBoundingClientRect().width : 0;
}
function clampEpFlex() {
  const full = document.getElementById('panes').getBoundingClientRect().width;
  const reserved = _rzWidth() + _aiPanelReservedWidth();
  const available = full - reserved;
  if (available <= 0 || full <= 0) return;
  const cur = eP.getBoundingClientRect().width;
  const w = Math.max(200, Math.min(available - 200, cur));
  eP.style.flex = `0 0 ${((w / full) * 100).toFixed(3)}%`;
}
rz.addEventListener('mousedown', e => {
  drag = true;
  sx = e.clientX;
  sw = eP.getBoundingClientRect().width;
  rz.classList.add('on');
  document.body.style.cursor = 'col-resize';
  e.preventDefault();
});
document.addEventListener('mousemove', e => {
  if (!drag) return;
  const full = document.getElementById('panes').getBoundingClientRect().width;
  const tot = full - _rzWidth() - _aiPanelReservedWidth();
  const w = Math.max(200, Math.min(tot - 200, sw + (e.clientX - sx)));
  eP.style.flex = `0 0 ${((w / full) * 100).toFixed(3)}%`;
});
window.addEventListener('resize', clampEpFlex);
document.addEventListener('mouseup', () => {
  if (!drag) return;
  drag = false;
  rz.classList.remove('on');
  document.body.style.cursor = '';
  _syncRzAria();
});

// Ширина редактора в процентах от области панелей (для aria-valuenow)
function _syncRzAria() {
  const full = document.getElementById('panes').getBoundingClientRect().width;
  if (full > 0) rz.setAttribute('aria-valuenow', Math.round((eP.getBoundingClientRect().width / full) * 100));
}
// Задаёт ширину редактора в пикселях с теми же ограничениями, что и при перетаскивании
function _setEpWidth(w) {
  const full = document.getElementById('panes').getBoundingClientRect().width;
  const tot = full - _rzWidth() - _aiPanelReservedWidth();
  if (full <= 0 || tot <= 400) return;
  w = Math.max(200, Math.min(tot - 200, w));
  eP.style.flex = `0 0 ${((w / full) * 100).toFixed(3)}%`;
  _syncRzAria();
}
// Двойной щелчок — вернуть исходное соотношение (золотое сечение), как у разделителей в macOS
rz.addEventListener('dblclick', () => {
  eP.style.flex = '';
  if (_aiPanelReservedWidth()) _splitForAiPanel(true);
  _syncRzAria();
});
// Клавиатура: ←/→ — шаг 2 % (с Shift — 10 %), Home/End — крайние положения
rz.addEventListener('keydown', e => {
  const full = document.getElementById('panes').getBoundingClientRect().width;
  const cur = eP.getBoundingClientRect().width;
  const step = full * (e.shiftKey ? 0.1 : 0.02);
  let w = null;
  if (e.key === 'ArrowLeft') w = cur - step;
  else if (e.key === 'ArrowRight') w = cur + step;
  else if (e.key === 'Home') w = 0;
  else if (e.key === 'End') w = Infinity;
  else if (e.key === 'Enter') {
    rz.dispatchEvent(new MouseEvent('dblclick'));
    e.preventDefault();
    return;
  }
  if (w === null) return;
  e.preventDefault();
  _setEpWidth(w);
});
rz.setAttribute('aria-valuemin', '0');
rz.setAttribute('aria-valuemax', '100');
requestAnimationFrame(_syncRzAria);

// Словарь локализации интерфейса и шаблонов документа по умолчанию для каждого языка
// Английский встроен в код (запасной язык); остальные языки загружаются по требованию
// из lang/<код>.json и добавляются в LANGS (см. loadLangFile)
const LANGS = {
  en: {
    chars: 'chars',
    words: 'words',
    lines: 'lines',
    pdfPages: 'pages',
    pageBreak: 'Page break',
    ttPageBreak: 'Page break (\\newpage)',
    settingsPagesTitle: 'Pages',
    settingsPrintPreviewLabel: 'Print view',
    settingsPrintPreviewDesc:
      'Show the preview pane as A4 pages, the same as in the exported PDF. This is the same switch as the Print view button above the preview.',
    editorLabel: 'Editor',
    previewLabel: 'Preview',
    tabEdit: 'Edit',
    tabPreview: 'Preview',
    codeCopy: 'Copy',
    codeCopied: 'Copied',
    emptyTitle: 'Preview Area',
    emptyDesc: 'Type Markdown in the editor to see a live preview',
    aboutBtnTitle: 'Credits & Copyright',
    aiBtnTitle: 'AI Assistant',
    aiWelcome:
      'Hi! I\'m the AI Assistant (Claude) for this Markdown editor.<br><br>Enter your Anthropic API key and press "Save", then select text and click a preset, or ask anything freely.',
    aiKeyPlaceholder: 'Enter Anthropic API key…',
    aiSaveBtn: 'Save',
    aiSavedBtn: 'Saved',
    aiPresetContinue: 'Continue',
    aiPresetSummarize: 'Summarize',
    aiPresetTranslateEn: 'To English',
    aiPresetProofread: 'Proofread',
    aiPresetBullet: 'Bulletize',
    aiPresetContinuePrompt: 'Continue writing',
    aiPresetSummarizePrompt: 'Summarize this',
    aiPresetTranslateEnPrompt: 'Translate to English',
    aiPresetProofreadPrompt: 'Proofread and correct this',
    aiPresetBulletPrompt: 'Convert to a bullet list',
    aiPresetTranslateNative: 'To Russian',
    aiPresetTranslateNativePrompt: 'Translate to Russian',
    aiPresetFactcheck: 'Fact-check',
    aiPresetFactcheckPrompt:
      'Fact-check this text and correct any claims that are inaccurate, outdated, or unverifiable. Return the corrected text directly, with no annotations or notes about what changed. If everything checks out, return the text unchanged.',
    aiInputPlaceholder: 'Ask a question or give an instruction…',
    aiInsertBtn: 'Insert into editor',
    aiAcceptBtn: 'Accept',
    aiRejectBtn: 'Reject',
    aiEditApplied: 'Applied to editor',
    aiEditDiscarded: 'Discarded',
    aiEditStale: 'Editor changed — could not apply',
    aiKeyWarning: 'Please enter your {backend} API key and press "Save".',
    aiThinking: 'Thinking…',
    pvPopBtnTitle: 'Open in new window',
    printPreview: 'Print view',
    printPreviewTitle: 'Show pages as in the exported PDF (print preview)',
    printPreviewPages: '{n} pages',
    printPreviewEmpty: 'The document is empty',
    printPreviewFailed: 'Could not build the print preview (an internet connection is needed the first time)',
    ttTikz: 'TikZ figure (```tikz ... ```)',
    tikzLoadError: 'TikZ: could not load the TeX engine (an internet connection is needed the first time).',
    tikzCompileError: 'TikZ: compilation failed. Check the code for errors.',
    tikzUnsupportedPkgs: 'Packages not available in the browser TeX: {pkgs}',
    aiModelsRefreshTitle: 'Reload the model list from the API',
    aiModelsFetchError: 'Could not load the model list: ',
    aiModelNotFound: 'This model is not available. Press ↻ to reload the model list and pick another one.',
    aiRefusal: 'The model declined to answer this request.',
    aiErrorPrefix: 'Error: ',
    aiSelectedSuffix: ' (selected text: {n} chars)',
    aiEmptyResponse: '(empty response)',
    aiNavWarning: 'The AI is still responding. If you leave now, the response will be lost. Continue?',
    aiNavYes: 'Leave',
    loadingFile: 'Loading file…',
    pdfGenerating: 'Creating PDF…',
    docxGenerating: 'Creating DOCX…',
    importingFile: 'Converting the file…',
    fileImportFailed: 'Could not open “{name}”. If it is a DOCX or PDF file, check your internet connection and try again.',
    pdfNoText: 'This PDF contains no text (it may be a scanned image), so it cannot be converted to Markdown.',
    importEditedMsg:
      'This file was exported from Złoty MD and has been changed since. Open the document as it was exported, or convert the current content? Converted content may look slightly different.',
    importRestore: 'Exported document',
    importConvert: 'Current content',
    encTitle: 'Choose the text encoding',
    encMsg: 'The text encoding of “{name}” could not be detected automatically. Choose the encoding to open it with — the preview shows how the text will look. The text is converted to Unicode (UTF-8).',
    encPreview: 'Preview',
    encOpen: 'Open',
    encReplaced: '{n} characters cannot be read in this encoding and are shown as “�”.',
    docxError: 'Could not create the DOCX file. Check your internet connection and try again.',
    loadingLang: 'Loading language…',
    errModalTitle: 'Error',
    errOk: 'OK',
    dlgClose: 'Close',
    rzLabel: 'Resize editor and preview',
    dlgInsert: 'Insert',
    aiResetConfirmBtn: 'Reset',
    dlEmptyTitle: 'Nothing to download',
    dlEmptyMsg: 'The document is empty. Write something before downloading.',
    pvEmptyTitle: 'Cannot preview',
    pvEmptyMsg: 'The document is empty. Write something before previewing.',
    errLangInvalid: 'Invalid language code: “{lang}”.',
    errLangNotFound: 'The language file “{file}” was not found.',
    errLangHttp: 'Failed to load the language file “{file}” (HTTP {status}).',
    errLangNetwork:
      'Could not load the language file “{file}”. Check your internet connection. The file may not be cached for offline use yet.',
    errLangFile:
      'The language file “{file}” cannot be loaded when the page is opened directly from disk (file://). Please open it through a web server (http/https).',
    errLangFormat: 'The language file “{file}” is corrupted or has an invalid format.',
    aiTruncatedError:
      'Response was cut off (max output length reached) before producing any text. Try a shorter selection, or switch model.',
    aiDiffModalTitle: 'Review edit',
    aiReviewEditMsg: 'Edit proposed',
    aiOpenReviewBtn: 'Review',
    aiResetBtnTitle: 'Reset conversation',
    aiOfflineTitle: 'AI features are unavailable offline',
    aiResetConfirm: 'Clear the conversation history? This cannot be undone.',
    aiSystemPrompt:
      'You are an AI assistant that helps write and edit Markdown documents. Use Markdown syntax appropriately and give helpful answers. Keep responses concise and practical. The user has a deliberate personal notation style, so avoid rewriting it more than necessary — instead improve readability with targeted techniques, such as consolidating math expressions into LaTeX.',
    aiAttachBtnTitle: 'Attach file',
    aiRemoveFileTitle: 'Remove file',
    aiFileTooLarge: 'File "{name}" is too large (max {max}).',
    aiFileReadError: 'Could not read file "{name}".',
    aiUnsupportedFile: 'Unsupported file type: "{name}".',
    aiTooManyFiles: 'Max {max} files per message.',
    aboutAuthor: 'Author',
    aboutAnd: ' and ',
    aboutCopyright: 'Copyright',
    aboutVersion: 'Version',
    aboutLicense: 'License',
    aboutDesc:
      'A Markdown editor with golden-ratio proportions and a Google-inspired color palette.',
    aboutLibraries: 'Libraries',
    aboutLibKatexCopy: '© 2013–2020 Khan Academy and contributors',
    aboutLibMermaidCopy: '© 2014–2022 Knut Sveidqvist',
    aboutLibGoogleFontsBadge: 'SIL OFL 1.1',
    aboutLibGoogleSansCopy: '© 2025 The Google Sans Project Authors',
    aboutLibMarkedCopy: '© 2018+ MarkedJS, © 2011–2018 Christopher Jeffrey',
    aboutLibJetbrainsBadge: 'SIL OFL 1.1',
    aboutLibJetbrainsCopy: '© 2020 The JetBrains Mono Project Authors',
    aboutLibTikzjaxBadge: 'GPL-3.0-or-later',
    aboutLibTikzjaxCopy: '© Jim Fowler, Glenn Rice and contributors',
    langBtnTitle: 'Language',
    langAuto: 'Auto (device language)',
    tblDialogTitle: 'Insert custom table',
    tblColsLabel: 'Columns',
    tblRowsLabel: 'Rows (excluding header)',
    tblStripeLabel: 'Striped',
    tblBorderLabel: 'Bordered',
    tblCancelBtn: 'Cancel',
    tblInsertBtn: 'Insert',
    placeholder: 'Type Markdown here…\n\n# Heading\n**bold** *italic* `code`',
    defaultText: 'text',
    defaultLink: 'link',
    defaultImgAlt: 'alt text',
    tblHeaderDefault: 'Header',
    tblCellDefault: 'Cell',
    mermaidSyntaxError: 'Mermaid: syntax error (diagram syntax error)',
    savedLabel: 'Saved',
    toastSaving: 'Saving…',
    toastSaved: 'Saved',
    toastSaveFailed: 'Could not save',
    unsavedLabel: 'Unsaved',
    saveBtnTitle: 'Save (Ctrl+S)',
    readOnlyLabel: 'Read-only',
    roBarText: 'This document is being edited in another window. Here it is read-only.',
    roBarEdit: 'Edit here',
    settingsSaveTitle: 'Saving',
    settingsAutoSaveLabel: 'Autosave',
    settingsAutoSaveDesc: 'Save the document automatically while you type. When off, save with the Save button or Ctrl+S.',
    unsavedMsg: 'This document has unsaved changes. Save them before leaving?',
    unsavedSave: 'Save',
    unsavedDiscard: 'Don\'t save',
    unsavedCancel: 'Cancel',
    docsDeleteLocked: 'This document is open for editing in another window. Close it there or open another document there, then delete it.',
    tooLargeMsg: 'Content too large to save in cookie',
    downloadBtnTitle: 'Download',
    dlTitle: 'Download as…',
    dlHtmlDesc: 'Standalone HTML file',
    dlPdfDesc: 'Save as a PDF file',
    dlZmdDesc: 'Markdown + editor metadata',
    dlMdDesc: 'Standard Markdown file',
    dlDocxDesc: 'Word document',
    dlTxtDesc: 'Plain text file',
    dlHint: 'Select one or more formats',
    dlDownloadBtn: 'Download',
    docsBtnTitle: 'Documents',
    docsPanelTitle: 'Documents',
    docsNewBtn: 'New Document',
    docsOpenBtn: 'Open File',
    docsEmpty: 'No documents yet',
    docsDelete: 'Delete',
    docsConfirmDelete: 'Delete this document? This cannot be undone.',
    docsCantDeleteLast: 'You must have at least one document.',
    untitledDoc: 'Untitled Document',
    fileOpenFailed: 'Could not open the file “{name}”.',
    openWindow: 'Open',
    diffPrompt: 'Enter language name (leave blank for plain diff):',
    diffDefault: '- removed line\n+ added line',
    ttBold: 'Bold',
    ttItalic: 'Italic',
    ttStrike: 'Strikethrough',
    ttCode: 'Inline code',
    ttLink: 'Link',
    ttImage: 'Image',
    ttQuote: 'Blockquote',
    ttHr: 'Horizontal rule',
    ttBullet: 'Bullet list',
    ttOrdered: 'Numbered list',
    ttTask: 'Task list',
    ttCodeBlock: 'Code block',
    ttMathInline: 'Inline math ($...$)',
    ttMathBlock: 'Block math ($$...$$)',
    ttDiff: 'Diff block (diff / diff_lang)',
    ttMermaid: 'Mermaid diagram (```mermaid ... ```)',
    ttTable: 'Insert custom table',
    ttAlert: 'Callout (> [!NOTE])',
    ttFootnote: 'Footnote ([^1])',
    ttFrontMatter: 'Front matter (--- … ---)',
    fontSizeBtnTitle: 'Font size settings',
    fontPanelTitle: 'Font Sizes',
    fontH1: 'H1',
    fontH2: 'H2',
    fontH3: 'H3',
    fontBody: 'Body',
    fontLatex: 'LaTeX',
    fontMermaid: 'Mermaid',
    fontCode: 'Code',
    fontReset: 'Reset to Defaults',
    settingsBtnTitle: 'Settings',
    settingsTitle: 'Settings',
    settingsRenderTitle: 'HTML Rendering',
    settingsHtmlLabel: 'Inline HTML',
    settingsHtmlDesc:
      'Render all raw HTML tags in Markdown (e.g. <div>, <span>, <table>, <iframe>…). When off, all tags are escaped and shown as plain text.',
    settingsAiDotLabel: 'Show the bump',
    settingsAiDotDesc: 'Show a small purple dot above the head of the AI Assistant icon.',
    settingsPreviewLabel: 'Preview',
    init: `# Welcome to Złoty MD 🎨

**Golden-ratio proportions** and a **Google-inspired color palette** — Markdown editing with a sense of design.

## ✦ Math with LaTeX

The golden ratio $\\phi = \\dfrac{1+\\sqrt{5}}{2} \\approx 1.618$ satisfies $\\phi^2 = \\phi + 1$.

Euler's identity — often called the most beautiful equation in mathematics:

$$e^{i\\pi} + 1 = 0$$

The golden ratio as a continued fraction:

$$\\phi = 1 + \\cfrac{1}{1 + \\cfrac{1}{1 + \\cfrac{1}{1 + \\cdots}}}$$

Gauss integral and Fibonacci closed form:

$$\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi} \\qquad F_n = \\frac{\\phi^n - \\psi^n}{\\sqrt{5}}$$

## Golden Ratio System

| Element | Value |
|---------|-------|
| Layout ratio | **61.8 %** / **38.2 %** |
| Spacing scale | 3, 5, 8, 13, 21, 34, 55, 89 px |
| Header height | **55 px** (Fibonacci) |
| Font sizes | 13, 21, 34 px |

## Code Example

\`\`\`javascript
// Golden ratio
const φ = (1 + Math.sqrt(5)) / 2; // 1.6180339887…
const fib = n => n <= 1 ? n : fib(n-1) + fib(n-2);
console.log([...Array(8)].map((_,i) => fib(i))); // [0,1,1,2,3,5,8,13]
\`\`\`

## Diff Example

\`\`\`diff
--- a/ratio.js
+++ b/ratio.js
@@ -1,6 +1,8 @@
 const φ = (1 + Math.sqrt(5)) / 2;
-const ratio = 0.5;
+const ratio = 1 / φ;           // golden complement 0.618…
+const inverse = φ - 1;         // same value, different form
 
 function layout(total) {
-  return { main: total * 0.5, side: total * 0.5 };
+  return { main: total * ratio, side: total * (1 - ratio) };
 }
\`\`\`

## Checklist

- [x] Golden ratio layout (61.8 / 38.2)
- [x] Google 4-color palette
- [x] Real-time preview · Draggable resizer
- [x] Language badge on code blocks (30+ languages)
- [x] Diff highlighting with \`\`\`diff\`\`\`
- [x] Mermaid diagrams with \`\`\`mermaid\`\`\`

## Mermaid Diagram

\`\`\`mermaid
flowchart LR
  A([Start]) --> B{Decision}
  B -- Yes --> C[Process A]
  B -- No  --> D[Process B]
  C --> E([End])
  D --> E
\`\`\`

## Sequence Diagram

\`\`\`mermaid
sequenceDiagram
  participant U as User
  participant E as Editor
  participant P as Preview
  U->>E: Type Markdown
  E->>P: Render HTML
  P-->>U: Live preview
\`\`\`

---

*Start writing your document!*
`
  }
};

// Встроенный список моделей — используется, пока список не получен из API (нет ключа, нет сети)
const AI_FALLBACK_MODELS = {
  anthropic: [
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', attach: true },
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', attach: true },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', attach: true }
  ],
  gemini: [
    { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash', attach: true },
    { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview', attach: true },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', attach: true }
  ]
};
// Модель по умолчанию, если пользователь ещё ничего не выбирал
const AI_DEFAULT_MODEL = { anthropic: 'claude-opus-5-5', gemini: 'gemini-3.6-flash' };
const AI_BACKEND_LABEL = { anthropic: 'Claude', gemini: 'Gemini' };
// Список моделей из API кэшируется в IndexedDB и обновляется раз в сутки
const AI_MODELS_CACHE_PREFIX = 'zmd_ai_models_';
const AI_MODELS_TTL = 24 * 60 * 60 * 1000;

// Текущие списки моделей по бэкендам: встроенные, пока не загружен кэш (_loadAiModelsCaches)
const AI_MODELS = {};
Object.keys(AI_FALLBACK_MODELS).forEach(b => {
  AI_MODELS[b] = AI_FALLBACK_MODELS[b];
});
// Время получения списка из API по бэкендам (для срока жизни кэша)
const _aiModelsFetchedAt = {};

// Бэкенд и модели выбираются для каждого разговора (документа) отдельно — см. _loadAiConversation
let AI_BACKEND = 'anthropic';
let AI_MODEL = AI_DEFAULT_MODEL.anthropic;
// Модели, выбранные вручную в текущем разговоре: { бэкенд: id модели }
let _aiModelChoice = {};
let _aiKey = '';

// Загружает из IndexedDB кэш списков моделей (вызывается до открытия документа)
async function _loadAiModelsCaches() {
  await Promise.all(
    Object.keys(AI_FALLBACK_MODELS).map(async b => {
      try {
        const c = JSON.parse((await idbGet(AI_MODELS_CACHE_PREFIX + b)) || 'null');
        if (c && Array.isArray(c.models) && c.models.length) {
          AI_MODELS[b] = c.models;
          _aiModelsFetchedAt[b] = c.fetchedAt || 0;
        }
      } catch (_) {}
    })
  );
}

// Выбирает модель из текущего списка: выбранная в разговоре → по умолчанию → первая в списке
function _pickAiModel() {
  const list = AI_MODELS[AI_BACKEND];
  const saved = _aiModelChoice[AI_BACKEND];
  if (saved && list.some(x => x.id === saved)) return saved;
  const def = AI_DEFAULT_MODEL[AI_BACKEND];
  if (list.some(x => x.id === def)) return def;
  return list[0].id;
}

// Запрашивает у Anthropic список доступных этому ключу моделей (GET /v1/models)
async function _fetchAnthropicModels() {
  const models = [];
  let after = '';
  for (let page = 0; page < 10; page++) {
    const res = await fetch(
      'https://api.anthropic.com/v1/models?limit=1000' + (after ? '&after_id=' + after : ''),
      {
        headers: {
          'x-api-key': _aiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        }
      }
    );
    if (!res.ok) throw new Error(await _aiErrorText(res));
    const data = await res.json();
    (data.data || []).forEach(m =>
      models.push({
        id: m.id,
        label: m.display_name || m.id,
        attach: m.capabilities?.image_input?.supported !== false
      })
    );
    if (!data.has_more || !data.last_id) break;
    after = encodeURIComponent(data.last_id);
  }
  return models;
}

// Модели Gemini, которые не подходят для текстового чата
const GEMINI_EXCLUDE_RE =
  /(tts|live|image|embedding|transcribe|robotics|native-audio|computer-use|nano-banana|omni|translate|aqa|gemma|learnlm)/i;

// Запрашивает у Google список моделей с поддержкой generateContent (GET /v1beta/models)
async function _fetchGeminiModels() {
  const models = [];
  let token = '';
  for (let page = 0; page < 10; page++) {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000' +
        (token ? '&pageToken=' + encodeURIComponent(token) : ''),
      { headers: { 'x-goog-api-key': _aiKey } }
    );
    if (!res.ok) throw new Error(await _aiErrorText(res));
    const data = await res.json();
    (data.models || []).forEach(m => {
      const id = (m.name || '').replace(/^models\//, '');
      if (!/^gemini-/.test(id) || GEMINI_EXCLUDE_RE.test(id)) return;
      if (!(m.supportedGenerationMethods || []).includes('generateContent')) return;
      models.push({ id, label: m.displayName || id, attach: true });
    });
    token = data.nextPageToken;
    if (!token) break;
  }
  // Новые версии выше: сортируем по номеру версии в ID по убыванию
  const ver = id => parseFloat((id.match(/^gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
  return models.sort((a, b) => ver(b.id) - ver(a.id) || a.id.localeCompare(b.id));
}

let _aiModelsLoading = false;
// Кнопка ↻ после успешного обновления ненадолго становится зелёной с галочкой
const AI_MODELS_OK_MS = 1800;
let _aiModelsOkTimer = null;

// Обновляет список моделей из API. force — без учёта срока кэша (кнопка ↻, сохранение ключа)
async function refreshAiModels(force) {
  if (_aiModelsLoading || _isOffline()) return;
  const t = LANGS[currentLang] || LANGS['en'];
  if (!_aiKey) {
    if (force) {
      const backendName = AI_BACKEND === 'gemini' ? 'Google AI Studio' : 'Anthropic';
      _aiAddMsg(t.aiKeyWarning.replace('{backend}', backendName), 'thinking', null, 'warn');
    }
    return;
  }
  const backend = AI_BACKEND;
  if (!force && Date.now() - (_aiModelsFetchedAt[backend] || 0) < AI_MODELS_TTL) return;
  const btn = document.getElementById('aiModelsRefreshBtn');
  _aiModelsLoading = true;
  // Нажатие во время показа галочки — снова вращение
  clearTimeout(_aiModelsOkTimer);
  let ok = false;
  if (btn) {
    btn.classList.remove('ok');
    btn.classList.add('spin');
  }
  try {
    const models =
      backend === 'gemini' ? await _fetchGeminiModels() : await _fetchAnthropicModels();
    if (!models.length) return;
    AI_MODELS[backend] = models;
    _aiModelsFetchedAt[backend] = Date.now();
    try {
      await idbSet(
        AI_MODELS_CACHE_PREFIX + backend,
        JSON.stringify({ fetchedAt: _aiModelsFetchedAt[backend], models })
      );
    } catch (_) {}
    if (backend === AI_BACKEND) {
      AI_MODEL = _pickAiModel();
      _populateAiSelects();
    }
    ok = true;
  } catch (err) {
    if (force) _aiAddMsg(t.aiModelsFetchError + err.message, 'thinking', null, 'warn');
  } finally {
    _aiModelsLoading = false;
    if (btn) {
      btn.classList.remove('spin');
      // Галочка — только когда обновление запросил пользователь (кнопка ↻, сохранение ключа)
      if (ok && force) {
        btn.classList.add('ok');
        _aiModelsOkTimer = setTimeout(() => btn.classList.remove('ok'), AI_MODELS_OK_MS);
      }
    }
  }
}

// Заполняет выпадающие списки бэкенда и модели ИИ на основе AI_MODELS
function _populateAiSelects() {
  const bSel = document.getElementById('aiBackendSelect');
  const mSel = document.getElementById('aiModelSelect');
  if (!bSel || !mSel) return;
  bSel.innerHTML = Object.keys(AI_MODELS)
    .map(
      b =>
        `<option value="${b}"${b === AI_BACKEND ? ' selected' : ''}>${AI_BACKEND_LABEL[b]}</option>`
    )
    .join('');
  // Названия моделей приходят из API — экранируем
  const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  mSel.innerHTML = AI_MODELS[AI_BACKEND].map(
    m =>
      `<option value="${esc(m.id)}"${m.id === AI_MODEL ? ' selected' : ''}>${esc(m.label)}</option>`
  ).join('');
  _updateAiAttachAvailability();
}

// Обновляет приветственный текст ИИ-панели с учётом выбранной модели
function _updateAiWelcomeText() {
  const el = document.getElementById('aiWelcomeMsg');
  if (el) {
    const label = AI_BACKEND_LABEL[AI_BACKEND];
    el.innerHTML = el.innerHTML.replace(/Claude|Gemini/g, label);
  }
  const keyInput = document.getElementById('aiKey');
  if (keyInput) {
    const providerName = AI_BACKEND === 'gemini' ? 'Google AI Studio' : 'Anthropic';
    keyInput.placeholder = keyInput.placeholder.replace(
      /Anthropic|Google AI Studio/g,
      providerName
    );
  }
}

function _currentAiModelSupportsAttach() {
  const list = AI_MODELS[AI_BACKEND] || [];
  const found = list.find(x => x.id === AI_MODEL);
  return found ? found.attach !== false : true;
}

function _updateAiAttachAvailability() {
  const btn = document.getElementById('aiAttachBtn');
  const input = document.getElementById('aiFileInput');
  const supported = _currentAiModelSupportsAttach() && !_isOffline();
  if (btn) {
    btn.disabled = !supported;
    btn.classList.toggle('ai-attach-disabled', !supported);
  }
  if (input) input.disabled = !supported;
}

// Обработчик смены бэкенда ИИ (Anthropic/Gemini) в настройках
function onAiBackendChange() {
  const bSel = document.getElementById('aiBackendSelect');
  AI_BACKEND = bSel.value;
  AI_MODEL = _pickAiModel();
  _applyAiSelection();
  _saveAiConversation();
}

// Обработчик смены конкретной модели ИИ
function onAiModelChange() {
  const mSel = document.getElementById('aiModelSelect');
  AI_MODEL = mSel.value;
  _aiModelChoice[AI_BACKEND] = AI_MODEL;
  _updateAiAttachAvailability();
  _saveAiConversation();
}

// Показывает бэкенд и модель текущего разговора в панели ИИ и подгружает ключ этого бэкенда
function _applyAiSelection() {
  _populateAiSelects();
  _updateAiWelcomeText();
  _loadAiKeyForBackend().then(() => refreshAiModels(false));
}

// Загружает сохранённый API-ключ для текущего выбранного бэкенда (отдельно для Claude и Gemini, хранится в IndexedDB)
async function _loadAiKeyForBackend() {
  const backend = AI_BACKEND;
  try {
    const k = await idbGet('zmd_ai_key_' + backend);
    // Пока ключ читался, бэкенд мог смениться (другой документ) — устаревший ключ не применяем
    if (backend !== AI_BACKEND) return;
    _aiKey = k || '';
    const inp = document.getElementById('aiKey');
    if (inp) inp.value = _aiKey;
  } catch (_) {}
}

// Применяет выбранный язык интерфейса: обновляет тексты, шаблон документа и направление письма
function applyLang(code) {
  const t = LANGS[code];
  if (!t) return;
  currentLang = code;
  document.documentElement.lang = code;

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (t[key] !== undefined) el.textContent = t[key];
  });

  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    if (t[key] !== undefined) el.title = t[key];
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria');
    if (t[key] !== undefined) el.setAttribute('aria-label', t[key]);
  });
  // Кнопки-крестики без текста: доступное имя «Закрыть» на текущем языке
  document.querySelectorAll('.about-close').forEach(el => el.setAttribute('aria-label', t.dlgClose || 'Close'));

  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const key = el.getAttribute('data-i18n-html');
    if (t[key] !== undefined) el.innerHTML = t[key];
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (t[key] !== undefined) el.placeholder = t[key];
  });
  _updateAiWelcomeText();
  // applyLang вызывается до объявления части ИИ-переменных, поэтому защищаемся try/catch
  try {
    updateAiOnlineState();
  } catch (_) {}

  document.querySelectorAll('[data-i18n-prompt]').forEach(el => {
    const key = el.getAttribute('data-i18n-prompt');
    if (t[key] !== undefined) el.dataset.prompt = t[key];
  });

  ed.placeholder = t.placeholder;

  document.getElementById('langCurrent').textContent = code.toUpperCase();
  syncLangMenu();

  const chip = document.getElementById('saveChip');
  if (chip) {
    const state = chip.className.replace('save-chip', '').trim();
    if (state) setSaveStatus(state);
  }

  if (document.getElementById('settingsModal')?.classList.contains('open')) {
    const descEl = document.querySelector('#settingsModal [data-i18n="settingsHtmlDesc"]');
    if (descEl && t.settingsHtmlDesc) descEl.textContent = t.settingsHtmlDesc;
    const dotDescEl = document.querySelector('#settingsModal [data-i18n="settingsAiDotDesc"]');
    if (dotDescEl && t.settingsAiDotDesc) dotDescEl.textContent = t.settingsAiDotDesc;
  }
  // Составные сообщения превью (TikZ) и индикатор загрузки, если он сейчас показан
  _refreshTikzErrors();
  // Подписи печатного предпросмотра (число страниц, сообщение)
  _updatePrintPvLabel();
  const ppMsg = document.getElementById('pvPrintMsg');
  if (ppMsg && ppMsg.dataset.key) ppMsg.textContent = tr(ppMsg.dataset.key);
  try {
    if (_busyStack.length) _renderBusy();
  } catch (_) {}
  // Подписи блоков \newpage
  mo.querySelectorAll('.zmd-pagebreak').forEach(n => (n.dataset.label = tr('pageBreak')));
  // Язык документа (lang) влияет на подбор шрифтов — пересчитываем страницы PDF
  schedulePdfPageCount();
}

// Допустимый формат кода языка (защита от подстановки произвольного пути в fetch)
const LANG_CODE_RE = /^[a-z]{2,3}(-[A-Za-z0-9]+)?$/;
// Промисы текущих загрузок: повторный запрос того же языка не дублирует fetch
const _langLoading = {};
// Создаёт ошибку загрузки языка с типом (kind), по которому выбирается текст сообщения
function makeLangError(kind, code, status) {
  const err = new Error('Language load error: ' + kind + ' (' + code + ')');
  err.kind = kind;
  err.langCode = code;
  err.status = status;
  return err;
}

// Загружает lang/<код>.js через <script> (способ для file://, где fetch недоступен).
// Файл кладёт словарь в window.ZMD_LANGS[код]; возвращает этот объект.
function loadLangScript(code) {
  return new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = 'lang/' + code + '.js';
    sc.onload = () => {
      sc.remove();
      const data = window.ZMD_LANGS && window.ZMD_LANGS[code];
      if (data) resolve(data);
      else reject(makeLangError('format', code));
    };
    sc.onerror = () => {
      sc.remove();
      reject(makeLangError('notfound', code));
    };
    document.head.appendChild(sc);
  });
}

// Загружает lang/<код>.json в LANGS (английский встроен, остальные — по требованию).
// Бросает ошибку с полем kind: invalid | file | network | notfound | http | format
async function loadLangFile(code) {
  if (LANGS[code]) return true;
  if (!LANG_CODE_RE.test(code)) throw makeLangError('invalid', code);
  if (!_langLoading[code]) {
    const stopBusy = startBusy('loadingLang'); // индикатор на время загрузки файла языка
    _langLoading[code] = (async () => {
      let data;
      if (location.protocol === 'file:') {
        // При открытии с диска fetch блокируется CORS, поэтому подключаем lang/<код>.js через <script>
        data = await loadLangScript(code);
      } else {
        let res;
        try {
          res = await fetch('lang/' + code + '.json');
        } catch (e) {
          throw makeLangError('network', code);
        }
        if (!res.ok) throw makeLangError(res.status === 404 ? 'notfound' : 'http', code, res.status);
        try {
          data = await res.json();
        } catch (e) {
          throw makeLangError('format', code);
        }
      }
      if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.init !== 'string') {
        throw makeLangError('format', code);
      }
      // Недостающие ключи подставляются из английского (фолбэк по каждому ключу)
      LANGS[code] = withEnglishFallback(code, data);
      return true;
    })().finally(() => {
      delete _langLoading[code];
      stopBusy();
    });
  }
  return _langLoading[code];
}

// Индикатор загрузки: счётчик активных операций. Показывается с небольшой задержкой,
// чтобы быстрые операции (файл из кэша, мгновенное чтение) не заставляли его мигать.
const BUSY_SHOW_DELAY_MS = 150;
const _busyStack = []; // активные операции (ключи строк интерфейса); показывается последняя
let _busyTimer = null;

// Обновляет видимость и текст индикатора по текущему состоянию стека
function _renderBusy() {
  const box = document.getElementById('busyIndicator');
  const txt = document.getElementById('busyText');
  if (!box || !txt) return;
  if (!_busyStack.length) {
    clearTimeout(_busyTimer);
    _busyTimer = null;
    box.classList.remove('show');
    box.setAttribute('aria-hidden', 'true');
    document.documentElement.removeAttribute('aria-busy');
    return;
  }
  // Текст берём на момент показа: к этому времени язык мог уже смениться
  txt.textContent = tr(_busyStack[_busyStack.length - 1].key);
  if (box.classList.contains('show') || _busyTimer) return;
  _busyTimer = setTimeout(() => {
    _busyTimer = null;
    if (!_busyStack.length) return;
    txt.textContent = tr(_busyStack[_busyStack.length - 1].key);
    box.classList.add('show');
    box.setAttribute('aria-hidden', 'false');
    document.documentElement.setAttribute('aria-busy', 'true');
  }, BUSY_SHOW_DELAY_MS);
}

// Начинает операцию с индикатором. Возвращает функцию остановки (повторный вызов безопасен)
function startBusy(key) {
  const entry = { key };
  _busyStack.push(entry);
  _renderBusy();
  return function stopBusy() {
    const i = _busyStack.indexOf(entry);
    if (i === -1) return;
    _busyStack.splice(i, 1);
    _renderBusy();
  };
}

// Дополняет загруженный словарь английскими строками: ключи, которых нет в файле языка
// (или их значение null/undefined), берутся из встроенного английского, а не остаются от прошлого языка
function withEnglishFallback(code, data) {
  const merged = Object.assign({}, LANGS.en);
  const missing = [];
  Object.keys(LANGS.en).forEach(k => {
    if (data[k] === undefined || data[k] === null) missing.push(k);
  });
  Object.keys(data).forEach(k => {
    if (data[k] !== undefined && data[k] !== null) merged[k] = data[k];
  });
  if (missing.length) {
    // Список недостающих ключей — подсказка переводчикам; на работу интерфейса не влияет
    console.warn('[i18n] "' + code + '": ' + missing.length + ' key(s) missing, using English fallback:', missing);
  }
  return merged;
}

// Текст интерфейса на текущем языке; если ключа нет (или язык не загружен) — английский
function tr(key) {
  return (LANGS[currentLang] && LANGS[currentLang][key]) || LANGS.en[key] || '';
}

// Показывает модальное окно ошибки по центру экрана (разметка и стили — как у aiNavModal).
// Возвращает Promise, который выполняется после закрытия окна.
function showErrorModal(message, title) {
  return new Promise(resolve => {
    const overlay = document.getElementById('errOverlay');
    const modal = document.getElementById('errModal');
    const titleEl = document.getElementById('errTitle');
    const msgEl = document.getElementById('errMsg');
    const okBtn = document.getElementById('errOkBtn');
    titleEl.textContent = title || tr('errModalTitle');
    msgEl.textContent = message;
    okBtn.textContent = tr('errOk');
    overlay.classList.add('open');
    modal.classList.add('open');
    okBtn.focus();
    const cleanup = () => {
      overlay.classList.remove('open');
      modal.classList.remove('open');
      okBtn.removeEventListener('click', cleanup);
      overlay.removeEventListener('click', cleanup);
      document.removeEventListener('keydown', onKey, true);
      resolve();
    };
    const onKey = e => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        cleanup();
      }
    };
    okBtn.addEventListener('click', cleanup);
    overlay.addEventListener('click', cleanup);
    document.addEventListener('keydown', onKey, true);
  });
}

// Модальное окно подтверждения или ввода текста (вместо window.confirm / window.prompt).
// opts: { title, message, ok, cancel, alt, danger, input: { value, placeholder, suggestions } }.
// Результат: для подтверждения — true/false, для ввода — строка или null (отмена).
// alt — текст третьей кнопки (другое действие, слева); при нажатии на неё результат — 'alt'.
// Esc и щелчок по фону всегда означают «Отмена» и никогда не выполняют действие (Apple HIG)
function _openDialog(opts) {
  return new Promise(resolve => {
    const overlay = document.getElementById('dlgOverlay');
    const modal = document.getElementById('dlgModal');
    const input = document.getElementById('dlgInput');
    const list = document.getElementById('dlgList');
    const okBtn = document.getElementById('dlgOkBtn');
    const cancelBtn = document.getElementById('dlgCancelBtn');
    const altBtn = document.getElementById('dlgAltBtn');
    const withInput = !!opts.input;
    const prevFocus = document.activeElement;
    document.getElementById('dlgTitle').textContent = opts.title || '';
    document.getElementById('dlgMsg').textContent = opts.message || '';
    okBtn.textContent = opts.ok || tr('errOk');
    cancelBtn.textContent = opts.cancel || tr('unsavedCancel');
    altBtn.hidden = !opts.alt;
    altBtn.textContent = opts.alt || '';
    // Опасное действие (удаление, сброс) — красная кнопка, обычное — синяя
    okBtn.className = 'ai-nav-btn ' + (opts.danger ? 'ai-nav-btn-yes' : 'ai-nav-btn-save');
    modal.classList.toggle('has-input', withInput);
    modal.classList.toggle('has-alt', !!opts.alt);
    modal.setAttribute('role', withInput ? 'dialog' : 'alertdialog');
    list.replaceChildren();
    if (withInput) {
      input.value = opts.input.value || '';
      input.placeholder = opts.input.placeholder || '';
      (opts.input.suggestions || []).forEach(v => {
        const o = document.createElement('option');
        o.value = v;
        list.appendChild(o);
      });
    }
    overlay.classList.add('open');
    modal.classList.add('open');
    _fitDialogButtons(modal);
    // Фокус: поле ввода; для опасного подтверждения — «Отмена» (Enter не удалит случайно)
    if (withInput) {
      input.focus();
      input.select();
    } else (opts.danger ? cancelBtn : okBtn).focus();
    const done = ok => {
      overlay.classList.remove('open');
      modal.classList.remove('open');
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      altBtn.removeEventListener('click', onAlt);
      overlay.removeEventListener('click', onCancel);
      document.removeEventListener('keydown', onKey, true);
      if (prevFocus && typeof prevFocus.focus === 'function' && document.contains(prevFocus)) {
        try {
          prevFocus.focus({ preventScroll: true });
        } catch (e) {}
      }
      resolve(ok === 'alt' ? 'alt' : withInput ? (ok ? input.value : null) : ok);
    };
    const onOk = () => done(true);
    const onCancel = () => done(false);
    const onAlt = () => done('alt');
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        done(false);
      } else if (e.key === 'Enter' && e.target === input && !e.isComposing) {
        e.preventDefault();
        e.stopPropagation();
        done(true);
      } else if (e.key === 'Tab') {
        // Фокус не уходит из окна
        const items = [withInput ? input : null, opts.alt ? altBtn : null, cancelBtn, okBtn].filter(Boolean);
        const i = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length].focus();
      }
    };
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    altBtn.addEventListener('click', onAlt);
    overlay.addEventListener('click', onCancel);
    document.addEventListener('keydown', onKey, true);
  });
}
// Кнопки окна не помещаются в одну строку — ставим их столбцом во всю ширину:
// основная сверху, затем другой вариант, «Отмена» внизу (как в окнах Apple с длинными надписями)
function _fitDialogButtons(modal) {
  const row = modal.querySelector('.ai-nav-actions');
  if (!row) return;
  row.classList.remove('stacked');
  const btns = Array.from(row.querySelectorAll('button')).filter(b => !b.hidden && b.getClientRects().length);
  if (btns.length < 2) return;
  const top = btns[0].offsetTop;
  if (btns.some(b => Math.abs(b.offsetTop - top) > 2)) row.classList.add('stacked');
}
function showConfirmModal(message, opts) {
  return _openDialog(Object.assign({ message }, opts));
}
function showPromptModal(message, input, opts) {
  return _openDialog(Object.assign({ message, input: input || {} }, opts));
}

// ---------- Фокус в модальных окнах (по Apple HIG) ----------
// Общие правила для всех окон и панелей:
//   • при открытии фокус переходит в окно (если окно само не выбрало элемент — на само окно, чтобы
//     на телефоне не всплывала клавиатура, а экранный диктор прочитал заголовок);
//   • Tab / Shift+Tab ходят по кругу только внутри верхнего окна;
//   • Esc закрывает только верхнее окно (раньше закрывались все панели сразу);
//   • после закрытия фокус возвращается туда, где был до открытия (кнопка панели инструментов,
//     редактор), если окно не перевело его само.
// Состояние окна берётся из класса open, поэтому правила работают при любом способе открытия и закрытия.
const ZmdModals = (function () {
  // el — окно (получает фокус), host — элемент с классом open, close — закрытие по Esc
  // (null — Esc обрабатывает само окно), title — элемент заголовка
  const defs = [
    { el: 'aboutModal', close: () => closeAbout(), label: 'Złoty MD' },
    { el: 'fontModal', close: () => closeFontPanel(), title: '#fontModal .font-modal-header > span' },
    { el: 'settingsModal', close: () => closeSettings(), title: '#settingsModal .font-modal-header > span' },
    { el: 'docsModal', close: () => closeDocsPanel(), title: '#docsModal .font-modal-header > span' },
    { el: 'dlModal', close: () => closeDownloadMenu(), title: '#dlModal .dl-title' },
    { el: 'tblDlg', host: 'tblOverlay', close: () => closeTblDialog(), title: '#tblOverlay h3' },
    { el: 'diffmDlg', host: 'diffmOverlay', close: () => closeDiffModal(), title: '#diffmOverlay h3' },
    { el: 'aiNavModal', alert: true },
    { el: 'unsavedModal', alert: true },
    { el: 'errModal' },
    { el: 'dlgModal' },
    { el: 'encModal' }
  ];
  const stack = []; // открытые окна, последнее — верхнее
  let lastOutside = null; // последний элемент с фокусом вне окон
  const recent = []; // последние элементы с фокусом (в том числе внутри окон) — куда вернуть фокус

  const FOCUSABLE =
    'button, [href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
  function focusables(root) {
    return Array.from(root.querySelectorAll(FOCUSABLE)).filter(
      n => !n.disabled && !n.closest('[hidden], [inert]') && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden'
    );
  }
  function isOpen(d) {
    return d.hostEl.classList.contains('open');
  }
  function inAnyOpen(node) {
    return defs.some(d => d.dlg && isOpen(d) && d.dlg.contains(node));
  }
  function focusQuiet(node) {
    try {
      node.focus({ preventScroll: true });
    } catch (e) {}
  }
  // Элемент, на который можно вернуть фокус: ещё в документе, виден и не выключен
  function canFocus(node) {
    return node && node !== document.body && document.contains(node) && !node.disabled && node.getClientRects().length;
  }

  function onOpen(d) {
    if (stack.indexOf(d) === -1) stack.push(d);
    // Куда вернуть фокус: последний элемент вне этого окна (кнопка панели инструментов, редактор
    // или кнопка в окне под ним — например, «Удалить» в списке документов)
    const active = document.activeElement;
    let back = active && !d.dlg.contains(active) && active !== document.body ? active : null;
    for (let i = recent.length - 1; !back && i >= 0; i--) if (!d.dlg.contains(recent[i])) back = recent[i];
    d.returnTo = back || lastOutside;
    // Окно могло уже поставить фокус само (поле ввода, безопасная кнопка) — тогда не трогаем
    if (!d.dlg.contains(document.activeElement)) {
      const auto = d.dlg.querySelector('[data-autofocus]');
      focusQuiet(auto && auto.getClientRects().length ? auto : d.dlg);
    }
  }
  function onClose(d) {
    const i = stack.indexOf(d);
    if (i !== -1) stack.splice(i, 1);
    const active = document.activeElement;
    // Фокус остался в закрытом окне (или потерян) — возвращаем его на место
    if (!active || active === document.body || d.dlg.contains(active)) {
      const top = stack[stack.length - 1];
      const target = canFocus(d.returnTo) ? d.returnTo : top ? top.dlg : canFocus(lastOutside) ? lastOutside : null;
      if (target) focusQuiet(target);
      else if (window.innerWidth > 768) focusQuiet(ed);
    }
    d.returnTo = null;
  }

  function init() {
    defs.forEach(d => {
      d.dlg = document.getElementById(d.el);
      d.hostEl = d.host ? document.getElementById(d.host) : d.dlg;
      if (!d.dlg || !d.hostEl) return;
      if (!d.dlg.hasAttribute('role')) d.dlg.setAttribute('role', d.alert ? 'alertdialog' : 'dialog');
      d.dlg.setAttribute('aria-modal', 'true');
      d.dlg.setAttribute('tabindex', '-1');
      if (d.title && !d.dlg.hasAttribute('aria-labelledby')) {
        const t = document.querySelector(d.title);
        if (t) {
          if (!t.id) t.id = d.el + 'Title';
          d.dlg.setAttribute('aria-labelledby', t.id);
        }
      }
      if (d.label) d.dlg.setAttribute('aria-label', d.label);
      let was = isOpen(d);
      new MutationObserver(() => {
        const now = isOpen(d);
        if (now === was) return;
        was = now;
        if (now) onOpen(d);
        else onClose(d);
      }).observe(d.hostEl, { attributes: true, attributeFilter: ['class'] });
    });

    document.addEventListener('focusin', e => {
      if (!inAnyOpen(e.target)) lastOutside = e.target;
      if (e.target !== document.body && !defs.some(d => d.dlg === e.target)) {
        recent.push(e.target);
        if (recent.length > 8) recent.shift();
      }
    });

    // Esc — закрыть только верхнее окно. Окна-вопросы обрабатывают Esc сами (в фазе перехвата)
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
      const top = stack[stack.length - 1];
      if (!top || !top.close) return;
      e.preventDefault();
      top.close();
    });

    // Tab не выпускает фокус из верхнего окна. Обработчик на window в фазе всплытия: окна,
    // которые сами переводят фокус по Tab (preventDefault), здесь пропускаются
    window.addEventListener('keydown', e => {
      if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const top = stack[stack.length - 1];
      if (!top) return;
      const items = focusables(top.dlg);
      e.preventDefault();
      if (!items.length) {
        focusQuiet(top.dlg);
        return;
      }
      const i = items.indexOf(document.activeElement);
      let next;
      if (i === -1) next = e.shiftKey ? items[items.length - 1] : items[0];
      else next = items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length];
      focusQuiet(next);
    });
  }

  return { init, isOpen: () => stack.length > 0 };
})();
ZmdModals.init();

// Преобразует ошибку загрузки языка в локализованное сообщение и показывает модальное окно
function showLangError(err) {
  console.warn('Language file load failed:', err);
  const keyByKind = {
    invalid: 'errLangInvalid',
    file: 'errLangFile',
    network: 'errLangNetwork',
    notfound: 'errLangNotFound',
    http: 'errLangHttp',
    format: 'errLangFormat'
  };
  const code = err && err.langCode ? err.langCode : '?';
  const msg = tr(keyByKind[err && err.kind] || 'errLangNetwork')
    .replace(/\{lang\}/g, code)
    .replace(/\{file\}/g, 'lang/' + code + '.json')
    .replace(/\{status\}/g, err && err.status ? err.status : '');
  return showErrorModal(msg);
}

const IDB_LANG_KEY = 'zmd_lang';
// Сохраняет выбранный язык интерфейса в IndexedDB (глобальная настройка приложения)
async function saveLangSetting() {
  try {
    await idbSet(IDB_LANG_KEY, currentLang);
  } catch (e) {}
}
// Загружает ранее сохранённый язык интерфейса
async function loadLangSetting() {
  let raw = null;
  try {
    raw = await idbGet(IDB_LANG_KEY);
  } catch (e) {}
  if (!raw) {
    const code = await resolveBrowserLang();
    _langAuto = true;
    if (code !== currentLang) applyLang(code);
    else syncLangMenu();
    return;
  }
  _langAuto = false;
  syncLangMenu();
  try {
    await loadLangFile(raw);
    applyLang(raw);
  } catch (err) {
    // Сохранённый язык недоступен — остаёмся на текущем (английском) и сообщаем об ошибке
    showLangError(err);
  }
}

const LANG_AUTO = 'auto';
let _langAuto = true;

function syncLangMenu() {
  const active = _langAuto ? LANG_AUTO : currentLang;
  document.querySelectorAll('.lang-opt').forEach(b => {
    const on = b.dataset.lang === active;
    b.classList.toggle('active', on);
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    // В меню Tab не ходит по пунктам — только стрелки (как в меню macOS)
    b.tabIndex = -1;
  });
}

function getSupportedLangs() {
  const codes = ['en'];
  document.querySelectorAll('.lang-opt').forEach(b => {
    const code = b.dataset.lang;
    if (code && code !== LANG_AUTO && !codes.includes(code)) codes.push(code);
  });
  return codes;
}

function getBrowserLangCandidates() {
  const prefs =
    navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
  const supported = getSupportedLangs();
  const result = [];
  Array.from(prefs).forEach(pref => {
    const tag = String(pref || '').toLowerCase();
    if (!tag) return;
    const match =
      supported.find(c => c.toLowerCase() === tag) || supported.find(c => c.toLowerCase() === tag.split('-')[0]);
    if (match && !result.includes(match)) result.push(match);
  });
  return result;
}

async function resolveBrowserLang() {
  for (const code of getBrowserLangCandidates()) {
    if (code === 'en') return code;
    try {
      await loadLangFile(code);
      return code;
    } catch (err) {
      console.warn('Language file load failed:', err);
    }
  }
  return 'en';
}

// Устанавливает язык интерфейса и применяет его
let _langSwitchToken = 0;
async function setLang(code) {
  closeLang();
  // При быстрых кликах применяется только последний выбранный язык
  const token = ++_langSwitchToken;
  if (code === LANG_AUTO) {
    const target = await resolveBrowserLang();
    if (token !== _langSwitchToken) return;
    _langAuto = true;
    applyLang(target);
    try {
      await idbDelete(IDB_LANG_KEY);
    } catch (e) {}
    saveContent();
    return;
  }
  try {
    await loadLangFile(code);
  } catch (err) {
    // Файл недоступен (нет файла, офлайн без кэша, битый JSON) — язык не меняем, показываем ошибку
    if (token === _langSwitchToken) showLangError(err);
    return;
  }
  if (token !== _langSwitchToken) return;
  _langAuto = false;
  applyLang(code);
  saveLangSetting();
  saveContent();
}
// Открывает панель выбора языка.
// Открыли с клавиатуры (Enter, пробел, стрелка; у щелчка мышью event.detail > 0) — фокус на выбранном языке,
// мышью — фокус остаётся на кнопке, как в меню macOS
function toggleLang(ev, fromKeyboard) {
  const drop = document.getElementById('langDrop');
  const btn = document.getElementById('langBtn');
  const isOpen = drop.classList.contains('open');
  if (isOpen) {
    closeLang();
    return;
  }
  const r = btn.getBoundingClientRect();
  drop.style.top = r.bottom + 6 + 'px';
  drop.style.right = window.innerWidth - r.right + 'px';
  drop.classList.add('open');
  btn.setAttribute('aria-expanded', 'true');
  fitLangDrop(drop, r.bottom + 6);
  if (fromKeyboard || (ev && ev.detail === 0)) {
    const item = drop.querySelector('.lang-opt.active') || drop.querySelector('.lang-opt');
    if (item) item.focus({ preventScroll: true });
  }
}

// Клавиатура в меню языков: ↑/↓, Home/End, первая буква названия, Esc и Tab — закрыть
document.getElementById('langWrap').addEventListener('keydown', e => {
  const drop = document.getElementById('langDrop');
  const btn = document.getElementById('langBtn');
  const open = drop.classList.contains('open');
  if (!open) {
    if (e.target === btn && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      toggleLang(null, true);
    }
    return;
  }
  const items = Array.from(drop.querySelectorAll('.lang-opt'));
  const i = items.indexOf(document.activeElement);
  const go = n => {
    const it = items[Math.max(0, Math.min(items.length - 1, n))];
    if (it) it.focus();
  };
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeLang();
    btn.focus();
  } else if (e.key === 'Tab') {
    closeLang();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    go(i === -1 ? 0 : i + 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    go(i === -1 ? items.length - 1 : i - 1);
  } else if (e.key === 'Home' || e.key === 'PageUp') {
    e.preventDefault();
    go(0);
  } else if (e.key === 'End' || e.key === 'PageDown') {
    e.preventDefault();
    go(items.length - 1);
  } else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    // Переход к следующему пункту, название которого начинается с этой буквы
    const k = e.key.toLocaleLowerCase();
    for (let n = 1; n <= items.length; n++) {
      const it = items[(Math.max(i, 0) + n) % items.length];
      if (it.textContent.trim().toLocaleLowerCase().startsWith(k)) {
        e.preventDefault();
        it.focus();
        break;
      }
    }
  }
});

// Пять и более языков: высота списка ограничена (видно 5,5 пункта — последний обрезан,
// чтобы было понятно, что список прокручивается) и появляется вертикальная полоса прокрутки
const LANG_SCROLL_MIN = 5;
const LANG_VISIBLE_ITEMS = 5.5;
function fitLangDrop(drop, top) {
  const opts = drop.querySelectorAll('.lang-opt');
  if (opts.length < LANG_SCROLL_MIN) {
    drop.classList.remove('scroll');
    drop.style.maxHeight = '';
    return;
  }
  const cs = getComputedStyle(drop);
  const frame =
    parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  // offsetHeight, а не getBoundingClientRect: при открытии идёт анимация с transform
  const itemH = opts[0].offsetHeight;
  // Не выходим за нижний край окна (но показываем не меньше двух пунктов)
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const room = vh > 0 ? vh - top - 8 : Infinity;
  drop.style.maxHeight = Math.max(itemH * 2 + frame, Math.min(itemH * LANG_VISIBLE_ITEMS + frame, room)) + 'px';
  drop.classList.add('scroll');
  // Текущий язык — в видимой части списка (прокручиваем только сам список, не страницу)
  const active = drop.querySelector('.lang-opt.active');
  drop.scrollTop = 0;
  if (active && active.offsetTop + active.offsetHeight > drop.clientHeight) {
    drop.scrollTop = active.offsetTop - (drop.clientHeight - active.offsetHeight) / 2;
  }
}
// Закрывает панель выбора языка
function closeLang() {
  const drop = document.getElementById('langDrop');
  if (!drop.classList.contains('open')) return;
  const hadFocus = drop.contains(document.activeElement);
  drop.classList.remove('open');
  const btn = document.getElementById('langBtn');
  btn.setAttribute('aria-expanded', 'false');
  // Фокус был в меню — возвращаем его на кнопку, а не теряем
  if (hadFocus) btn.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  if (!document.getElementById('langWrap').contains(e.target)) closeLang();
});

// Twemoji (https://github.com/jdecked/twemoji) — код: MIT License, графика: CC BY 4.0
const TWEMOJI_SKIP =
  '#ed, pre, code, svg, textarea, select, option, script, style, noscript, iframe, .katex, .mermaid, [contenteditable]';
const _twemojiFailed = new Set();

function twemojiSrc(raw) {
  const icon = twemoji.convert.toCodePoint(raw.indexOf('\u200d') < 0 ? raw.replace(/\ufe0f/g, '') : raw);
  return twemoji.base + 'svg/' + icon + '.svg';
}

function twemojiImg(raw, src) {
  const img = document.createElement('img');
  img.className = 'emoji';
  img.alt = raw;
  img.draggable = false;
  img.onerror = () => {
    _twemojiFailed.add(src);
    if (img.parentNode) img.parentNode.replaceChild(document.createTextNode(raw), img);
  };
  img.src = src;
  return img;
}

function twemojiText(node) {
  const text = node.data;
  const frag = document.createDocumentFragment();
  let last = 0;
  let count = 0;
  twemoji.replace(text, function (raw) {
    const offset = arguments[arguments.length - 2];
    const src = twemojiSrc(raw);
    if (_twemojiFailed.has(src)) return raw;
    if (offset > last) frag.appendChild(document.createTextNode(text.slice(last, offset)));
    frag.appendChild(twemojiImg(raw, src));
    last = offset + raw.length;
    count++;
    return raw;
  });
  if (!count || !node.parentNode) return;
  if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
  node.parentNode.replaceChild(frag, node);
}

function applyTwemoji(root) {
  if (typeof twemoji === 'undefined' || !root || root.nodeType !== 1 || root.closest(TWEMOJI_SKIP)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      if (n.nodeType === 1) return n.matches(TWEMOJI_SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      return twemoji.test(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    }
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(twemojiText);
}

if (typeof twemoji !== 'undefined') {
  applyTwemoji(document.body);
  new MutationObserver(records => {
    records.forEach(r => {
      if (r.type === 'characterData') {
        applyTwemoji(r.target.parentElement);
        return;
      }
      r.addedNodes.forEach(n => applyTwemoji(n.nodeType === 1 ? n : n.parentElement));
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

// Настройки Mermaid — общие для превью и для экспорта (HTML, PDF, превью в новом окне)
const MERMAID_CONFIG = {
    startOnLoad: false,
    // Шрифт подписей — как у текста (Google Sans → Noto Sans JP): Mermaid измеряет им подписи
    fontFamily: "'Google Sans', 'Noto Sans JP', 'Noto Sans KR', sans-serif",
    securityLevel: 'loose',
    theme: 'base',
    themeVariables: {
      fontFamily: "'Google Sans', 'Noto Sans JP', 'Noto Sans KR', sans-serif",
      primaryColor: '#E8F0FE',
      primaryTextColor: '#1a1a2e',
      primaryBorderColor: '#4285F4',
      secondaryColor: '#E6F4EA',
      secondaryTextColor: '#1a2e1a',
      secondaryBorderColor: '#34A853',
      tertiaryColor: '#FEF7E0',
      tertiaryTextColor: '#2e200a',
      tertiaryBorderColor: '#FBBC04',
      background: '#ffffff',
      mainBkg: '#E8F0FE',
      nodeBorder: '#4285F4',
      clusterBkg: '#F8FAFD',
      clusterBorder: '#DDE3EA',
      titleColor: '#202124',
      edgeLabelBackground: '#ffffff',
      lineColor: '#5F6368',
      actorBkg: '#E8F0FE',
      actorBorder: '#4285F4',
      actorTextColor: '#202124',
      actorLineColor: '#DADCE0',
      signalColor: '#202124',
      signalTextColor: '#202124',
      activationBkgColor: '#FCE8E6',
      activationBorderColor: '#EA4335',
      labelBoxBkgColor: '#E6F4EA',
      labelBoxBorderColor: '#34A853',
      labelTextColor: '#202124',
      loopTextColor: '#202124',
      noteBkgColor: '#FEF7E0',
      noteBorderColor: '#FBBC04',
      noteTextColor: '#202124',
      git0: '#4285F4',
      git1: '#EA4335',
      git2: '#34A853',
      git3: '#FBBC04',
      git4: '#9C27B0',
      git5: '#00ACC1',
      git6: '#FF7043',
      git7: '#78909C',
      gitBranchLabel0: '#fff',
      gitBranchLabel1: '#fff',
      gitBranchLabel2: '#fff',
      gitBranchLabel3: '#202124',
      gitBranchLabel4: '#fff',
      gitBranchLabel5: '#fff',
      gitBranchLabel6: '#fff',
      gitBranchLabel7: '#fff',
      pie1: '#4285F4',
      pie2: '#EA4335',
      pie3: '#34A853',
      pie4: '#FBBC04',
      pie5: '#9C27B0',
      pie6: '#00ACC1',
      pie7: '#FF7043',
      pie8: '#78909C',
      taskBkgColor: '#E8F0FE',
      taskBorderColor: '#4285F4',
      taskTextColor: '#202124',
      taskTextOutsideColor: '#202124',
      taskTextClickableColor: '#4285F4',
      activeTaskBkgColor: '#FCE8E6',
      activeTaskBorderColor: '#EA4335',
      doneTaskBkgColor: '#E6F4EA',
      doneTaskBorderColor: '#34A853',
      critBkgColor: '#FCE8E6',
      critBorderColor: '#EA4335',
      todayLineColor: '#EA4335',
      gridColor: '#DADCE0',
      classText: '#202124',
      fillType0: '#E8F0FE',
      fillType1: '#E6F4EA',
      fillType2: '#FEF7E0',
      fillType3: '#FCE8E6',
      fillType4: '#EDE7F6',
      fillType5: '#E0F7FA',
      fillType6: '#FBE9E7',
      fillType7: '#ECEFF1',
      stateBkg: '#E8F0FE',
      stateBorder: '#4285F4',
      transitionColor: '#5F6368',
      transitionLabelColor: '#202124',
      specialStateColor: '#EA4335',
      errorBkgColor: '#FCE8E6',
      errorTextColor: '#EA4335',
      fillType0: '#E8F0FE',
      labelColor: '#202124',
      altSectionBkgColor: '#F8F9FA',
      attributeBackgroundColorEven: '#F8F9FA',
      attributeBackgroundColorOdd: '#ffffff',
      // Подписи состояний: без этого Mermaid берёт цвет фона узла (primaryColor) — текст не виден
      stateLabelColor: '#202124',
      compositeTitleBackground: '#F8F9FA'
    },
    flowchart: { htmlLabels: true, curve: 'basis' },
    sequence: { useMaxWidth: true, actorMargin: 50 },
    gantt: { useMaxWidth: true },
    pie: { useMaxWidth: true }
};
if (typeof mermaid !== 'undefined') mermaid.initialize(MERMAID_CONFIG);

// Mermaid иногда рисует за пределами своего viewBox (например, легенда круговой диаграммы) —
// такие части обрезались бы. viewBox расширяется до фактических границ рисунка.
// Функция без внешних зависимостей: её текст вставляется и в экспортируемый HTML
function _mmdFitViewBox(svg) {
  var vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(parseFloat);
  if (vb.length !== 4 || !(vb[2] > 0 && vb[3] > 0)) return;
  var bb;
  try {
    bb = svg.getBBox();
  } catch (e) {
    return;
  }
  if (!bb || !(bb.width > 0 && bb.height > 0)) return;
  var pad = 4;
  var x0 = Math.min(vb[0], bb.x - pad);
  var y0 = Math.min(vb[1], bb.y - pad);
  var x1 = Math.max(vb[0] + vb[2], bb.x + bb.width + pad);
  var y1 = Math.max(vb[1] + vb[3], bb.y + bb.height + pad);
  var nw = x1 - x0;
  var nh = y1 - y0;
  if (nw - vb[2] < 0.5 && nh - vb[3] < 0.5 && x0 === vb[0] && y0 === vb[1]) return;
  svg.setAttribute('viewBox', [x0, y0, nw, nh].join(' '));
  // Отображаемый размер растёт в той же пропорции
  var mw = parseFloat(svg.style.maxWidth);
  if (mw > 0) svg.style.maxWidth = mw * (nw / vb[2]) + 'px';
  var w = parseFloat(svg.getAttribute('width'));
  if (w > 0 && !/%/.test(svg.getAttribute('width'))) svg.setAttribute('width', w * (nw / vb[2]));
  var h = parseFloat(svg.getAttribute('height'));
  if (h > 0 && !/%/.test(svg.getAttribute('height'))) svg.setAttribute('height', h * (nh / vb[3]));
}

const INIT = LANGS['en'].init;
ed.value = INIT;
render(INIT);
if (window.innerWidth > 768) ed.focus();
applyLang('en');

// Открывает диалоговое окно «О программе»
function toggleAbout() {
  const overlay = document.getElementById('aboutOverlay');
  const modal = document.getElementById('aboutModal');
  const isOpen = modal.classList.contains('open');
  if (isOpen) {
    closeAbout();
  } else {
    overlay.classList.add('open');
    modal.classList.add('open');
    document.getElementById('aboutBtn').style.color = 'var(--gb)';
  }
}
// Закрывает диалоговое окно «О программе»
function closeAbout() {
  document.getElementById('aboutOverlay').classList.remove('open');
  document.getElementById('aboutModal').classList.remove('open');
  document.getElementById('aboutBtn').style.color = '';
}

const IDB_NAME = 'ZlotyMD';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

// Открывает (или создаёт) базу данных IndexedDB приложения
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = e => {
      e.target.result.createObjectStore(IDB_STORE);
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror = e => reject(e.target.error);
  });
}

// Универсальная запись значения в IndexedDB
async function idbSet(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const req = tx.objectStore(IDB_STORE).put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = e => reject(e.target.error);
  });
}

// Универсальное чтение значения из IndexedDB
async function idbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = e => resolve(e.target.result ?? null);
    req.onerror = e => reject(e.target.error);
  });
}

// Универсальное удаление значения из IndexedDB
async function idbDelete(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const req = tx.objectStore(IDB_STORE).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = e => reject(e.target.error);
  });
}

// Обновляет индикатор статуса сохранения (сохранено/не сохранено/ошибка)
function setSaveStatus(state) {
  const chip = document.getElementById('saveChip');
  const label = document.getElementById('saveLabel');
  const t = LANGS[currentLang] || LANGS['en'];
  chip.className = 'save-chip ' + state;
  if (state === 'saved') label.textContent = t.savedLabel || 'Saved';
  if (state === 'unsaved') label.textContent = t.unsavedLabel || 'Unsaved';
  if (state === 'error') label.textContent = t.tooLargeMsg || 'Too large';
  if (state === 'readonly') label.textContent = t.readOnlyLabel || 'Read-only';
}

// Применяет текущие размеры шрифтов к CSS-переменным документа
function applyFontSizesToDOM() {
  const root = document.documentElement;
  root.style.setProperty('--fz-h1', fontSizes.h1 + 'px');
  root.style.setProperty('--fz-h2', fontSizes.h2 + 'px');
  root.style.setProperty('--fz-h3', fontSizes.h3 + 'px');
  root.style.setProperty('--fz-body', fontSizes.body + 'px');
  root.style.setProperty('--fz-latex', fontSizes.latex + 'px');
  root.style.setProperty('--fz-mmd', fontSizes.mmd + 'px');
  root.style.setProperty('--fz-code', fontSizes.code + 'px');

  let styleTag = document.getElementById('zmd-font-style');
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = 'zmd-font-style';
    document.head.appendChild(styleTag);
  }
  styleTag.textContent = `
    .md h1{font-size:var(--fz-h1)!important;padding-bottom:${Math.round(fontSizes.h1 * 0.24)}px!important}
    .md h1::after{width:${Math.round(fontSizes.h1 * 1.6)}px!important;height:${Math.max(2, Math.round(fontSizes.h1 * 0.09))}px!important}
    .md h2{font-size:var(--fz-h2)!important}
    .md h2::before{height:${Math.round(fontSizes.h2 * 0.9)}px!important;width:${Math.max(3, Math.round(fontSizes.h2 * 0.22))}px!important}
    .md h3{font-size:var(--fz-h3)!important}
    .md p,.md li,.md td,.md th,.md blockquote{font-size:var(--fz-body)!important}
    .md .katex{font-size:var(--fz-latex)!important}
    .md .katex-display>.katex{font-size:var(--fz-latex)!important}
    .md .mermaid svg text,.md .mermaid svg .label{font-size:var(--fz-mmd)!important}
    .md pre code,.md code{font-size:var(--fz-code)!important}
  `;

  syncFontPanelUI();
  // Размер шрифта меняет раскладку — пересчитываем страницы PDF
  schedulePdfPageCount();
}

// Синхронизирует значения слайдеров/полей панели шрифтов с текущими размерами
function syncFontPanelUI() {
  Object.keys(fontSizes).forEach(key => {
    const s = document.getElementById('fs-' + key);
    const n = document.getElementById('fn-' + key);
    const p = document.getElementById('fp-' + key);
    if (s) s.value = Math.min(fontSizes[key], 70);
    if (n) n.value = fontSizes[key];
    if (p) p.style.fontSize = Math.min(fontSizes[key], 18) + 'px';
  });
}

// Обработчик изменения размера шрифта через слайдер
function onFontSlider(key, val) {
  fontSizes[key] = parseInt(val);
  const n = document.getElementById('fn-' + key);
  if (n) n.value = val;
  const p = document.getElementById('fp-' + key);
  if (p) p.style.fontSize = Math.min(parseInt(val), 18) + 'px';
  applyFontSizesToDOM();
  saveFontSizes();
}

// Обработчик изменения размера шрифта через числовое поле
function onFontNum(key, val) {
  const parsed = parseFloat(val);
  const v = !isFinite(parsed) || parsed <= 0 ? 1 : parsed;
  const n = document.getElementById('fn-' + key);
  if (n) n.value = v;
  fontSizes[key] = v;
  const s = document.getElementById('fs-' + key);
  if (s) s.value = Math.min(v, 70);
  const p = document.getElementById('fp-' + key);
  if (p) p.style.fontSize = Math.min(v, 18) + 'px';
  applyFontSizesToDOM();
  saveFontSizes();
}

// Сбрасывает размеры шрифтов к значениям по умолчанию
function resetFontSizes() {
  fontSizes = { ...FONT_DEFAULTS };
  applyFontSizesToDOM();
  saveFontSizes();
}

// Открывает/закрывает панель настроек шрифта
function toggleFontPanel() {
  const overlay = document.getElementById('fontOverlay');
  const modal = document.getElementById('fontModal');
  const isOpen = modal.classList.contains('open');
  if (isOpen) {
    closeFontPanel();
  } else {
    overlay.classList.add('open');
    modal.classList.add('open');
    document.getElementById('fontSizeBtn').style.color = 'var(--gb)';
    syncFontPanelUI();
  }
}
// Закрывает панель настроек шрифта
function closeFontPanel() {
  document.getElementById('fontOverlay').classList.remove('open');
  document.getElementById('fontModal').classList.remove('open');
  document.getElementById('fontSizeBtn').style.color = '';
}

// Возвращает размеры шрифтов по умолчанию для нового документа
function defaultFontSizesForNewDoc() {
  return { ...FONT_DEFAULTS };
}
// Сохраняет текущие размеры шрифтов в запись текущего документа
// (в режиме просмотра размеры меняются только в этом окне)
async function saveFontSizes() {
  if (!currentDocId || docReadOnly) return;
  try {
    await updateDocRecord(currentDocId, d => {
      d.fontSizes = { ...fontSizes };
    });
  } catch (e) {}
}

const IDB_SETTINGS_KEY = 'zmd_settings';

// Применяет сохранённые настройки приложения (например, режим рендеринга HTML)
function applySettings() {
  marked.setOptions({ gfm: true, breaks: true });
  const tog = document.getElementById('htmlToggle');
  if (tog) tog.setAttribute('aria-checked', appSettings.htmlRendering ? 'true' : 'false');
  // Фиолетовая точка на значке ИИ
  document.body.classList.toggle('ai-dot-on', !!appSettings.aiDot);
  const dotTog = document.getElementById('aiDotToggle');
  if (dotTog) dotTog.setAttribute('aria-checked', appSettings.aiDot ? 'true' : 'false');
  const saveTog = document.getElementById('autoSaveToggle');
  if (saveTog) saveTog.setAttribute('aria-checked', appSettings.autoSave ? 'true' : 'false');
  updateSettingsPreview();
  if (ed.value) _render(ed.value);
}

// Обновляет предпросмотр в соответствии с текущими настройками
function updateSettingsPreview() {
  const out = document.getElementById('settingsPreviewOutput');
  if (!out) return;
  const sample =
    '<span style="color:#EA4335;font-weight:700">colored</span>, <u>underline</u>, <mark>highlight</mark>, <sup>sup</sup>, <kbd>Ctrl+S</kbd>';
  if (appSettings.htmlRendering) {
    out.innerHTML = marked.parseInline(sample);
  } else {
    out.textContent = sample;
  }
}

// Переключает разрешение/запрет рендеринга сырого HTML внутри Markdown
function toggleHtmlRendering() {
  appSettings.htmlRendering = !appSettings.htmlRendering;
  applySettings();
  saveSettings();
}

// Переключает показ фиолетовой точки на значке ИИ
function toggleAiDot() {
  appSettings.aiDot = !appSettings.aiDot;
  applySettings();
  saveSettings();
}

// Включает/выключает автосохранение; при включении несохранённые изменения сохраняются
function toggleAutoSave() {
  appSettings.autoSave = !appSettings.autoSave;
  applySettings();
  saveSettings();
  scheduleAutosave();
}

// Сохраняет настройки приложения в IndexedDB; другие окна применяют их сразу
async function saveSettings() {
  try {
    await idbSet(IDB_SETTINGS_KEY, JSON.stringify(appSettings));
    _bcPost({ type: 'settings' });
  } catch (e) {}
}

// Загружает настройки приложения из IndexedDB (настройки, которых ещё нет в сохранённых, — по умолчанию)
async function loadSettings() {
  try {
    const raw = await idbGet(IDB_SETTINGS_KEY);
    if (raw) appSettings = { ...SETTINGS_DEFAULTS, ...JSON.parse(raw) };
  } catch (e) {}
  applySettings();
}

// Открывает панель настроек
function toggleSettings() {
  const overlay = document.getElementById('settingsOverlay');
  const modal = document.getElementById('settingsModal');
  const isOpen = modal.classList.contains('open');
  if (isOpen) {
    closeSettings();
  } else {
    overlay.classList.add('open');
    modal.classList.add('open');
    document.getElementById('settingsBtn').style.color = 'var(--gb)';
    updateSettingsPreview();
    const t = LANGS[currentLang] || LANGS['en'];
    ['settingsHtmlDesc', 'settingsAiDotDesc', 'settingsAutoSaveDesc', 'settingsPrintPreviewDesc'].forEach(key => {
      const el = document.querySelector(`#settingsModal [data-i18n="${key}"]`);
      if (el && t[key]) el.textContent = t[key];
    });
  }
}
// Закрывает панель настроек
function closeSettings() {
  document.getElementById('settingsOverlay').classList.remove('open');
  document.getElementById('settingsModal').classList.remove('open');
  document.getElementById('settingsBtn').style.color = '';
}

const IDB_DOC_PREFIX = 'zmd_doc_';
const IDB_INDEX_KEY = 'zmd_doc_index';
const IDB_CURRENT_KEY = 'zmd_current_doc';

let docIndex = [];
let currentDocId = null;
let currentDocMeta = null;
let switchingDoc = false;

function genDocId() {
  return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Загружает индекс всех сохранённых документов
async function loadDocIndex() {
  try {
    const raw = await idbGet(IDB_INDEX_KEY);
    docIndex = raw ? JSON.parse(raw) : [];
  } catch (e) {
    docIndex = [];
  }
  return docIndex;
}
// Сохраняет индекс документов в IndexedDB
async function persistDocIndex() {
  try {
    await idbSet(IDB_INDEX_KEY, JSON.stringify(docIndex));
  } catch (e) {}
}
// Загружает полную запись документа по его идентификатору
async function loadDocRecord(id) {
  try {
    const raw = await idbGet(IDB_DOC_PREFIX + id);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
// Сохраняет запись документа в IndexedDB
async function persistDocRecord(id, data) {
  await idbSet(IDB_DOC_PREFIX + id, JSON.stringify(data));
}
// Удаляет запись документа из IndexedDB
async function removeDocRecord(id) {
  try {
    await idbDelete(IDB_DOC_PREFIX + id);
  } catch (e) {}
}
// Запоминает, какой документ был открыт последним
async function setCurrentDocId(id) {
  currentDocId = id;
  try {
    await idbSet(IDB_CURRENT_KEY, id);
  } catch (e) {}
}
// Получает идентификатор последнего открытого документа
async function getStoredCurrentDocId() {
  try {
    return await idbGet(IDB_CURRENT_KEY);
  } catch (e) {
    return null;
  }
}

// Генерирует имя документа по умолчанию («Без названия»)
function untitledDocName() {
  const t = LANGS[currentLang] || LANGS['en'];
  return t.untitledDoc || 'Untitled Document';
}


// Создаёт новый документ (список документов обновляется во всех окнах)
async function createNewDoc() {
  const t = LANGS[currentLang] || LANGS['en'];
  const id = genDocId();
  const data = {
    name: untitledDocName(),
    content: t.init,
    fontSizes: defaultFontSizesForNewDoc(),
    scrollEd: 0,
    scrollPv: 0
  };
  await persistDocRecord(id, data);
  await updateDocIndex(list => list.unshift({ id, name: data.name, updatedAt: Date.now() }));
  return id;
}

// Немедленно сохраняет текущий документ, сбрасывая отложенные таймеры
async function flushCurrentDocSave() {
  clearTimeout(saveTimer);
  clearTimeout(scrollSaveTimer);
  if (!currentDocId) return;
  await saveContent();
}

// Сохраняет содержимое, положение прокрутки и размеры шрифтов текущего документа.
// Имя берётся из сохранённой записи: его могли изменить в другом окне
async function saveContent() {
  if (!currentDocId || switchingDoc || docReadOnly) return false;
  const id = currentDocId;
  const content = ed.value;
  try {
    const fill = d => {
      d.content = content;
      d.fontSizes = { ...fontSizes };
      d.scrollEd = ed.scrollTop;
      d.scrollPv = pv.scrollTop;
    };
    const data = await updateDocRecord(id, fill);
    if (!data) {
      const fresh = { name: (currentDocMeta && currentDocMeta.name) || untitledDocName() };
      fill(fresh);
      await persistDocRecord(id, fresh);
    }
    if (id !== currentDocId) return true;
    _savedContent = content;
    await updateDocIndex(list => {
      const item = list.find(d => d.id === id);
      if (item) item.updatedAt = Date.now();
    });
    if (id === currentDocId && !docReadOnly) setSaveStatus(ed.value === _savedContent ? 'saved' : 'unsaved');
    return true;
  } catch (e) {
    setSaveStatus('error');
    return false;
  }
}

let _toastTimer = null;
function showToast(text, kind, duration) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  clearTimeout(_toastTimer);
  el.textContent = text;
  el.className = 'toast show ' + (kind || '');
  if (duration) _toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

// Сохранение вручную: кнопка «Сохранить» и Ctrl+S
async function saveNow() {
  if (_roGuard()) return;
  clearTimeout(saveTimer);
  const t = LANGS[currentLang] || LANGS['en'];
  showToast(t.toastSaving || LANGS['en'].toastSaving, 'saving');
  const ok = await saveContent();
  if (ok) showToast(t.toastSaved || LANGS['en'].toastSaved, 'ok', 1800);
  else showToast(t.toastSaveFailed || LANGS['en'].toastSaveFailed, 'err', 3000);
}

let saveTimer = null;
// После каждого изменения: статус «сохранено/не сохранено», передача текста окнам просмотра
// и автосохранение с задержкой (если оно включено)
function scheduleAutosave() {
  if (switchingDoc || docReadOnly || !currentDocId) return;
  _broadcastContent();
  clearTimeout(saveTimer);
  if (ed.value === _savedContent) {
    setSaveStatus('saved');
    return;
  }
  setSaveStatus('unsaved');
  if (appSettings.autoSave) saveTimer = setTimeout(saveContent, 1500);
}

let scrollSaveTimer = null;
// Планирует сохранение позиции прокрутки отдельным лёгким debounce
function scheduleScrollSave() {
  if (switchingDoc || !currentDocId || docReadOnly) return;
  clearTimeout(scrollSaveTimer);
  scrollSaveTimer = setTimeout(() => {
    if (docReadOnly || !currentDocId) return;
    updateDocRecord(currentDocId, d => {
      d.scrollEd = ed.scrollTop;
      d.scrollPv = pv.scrollTop;
    }).catch(() => {});
  }, 400);
}
ed.addEventListener('scroll', scheduleScrollSave);
pv.addEventListener('scroll', scheduleScrollSave);

// ---------- Несколько окон ----------
// Документ редактирует только одно окно: на каждый открытый документ берётся блокировка Web Locks.
// Другие окна с тем же документом показывают его только для просмотра и получают текст через
// BroadcastChannel; кнопка «Редактировать здесь» передаёт право редактирования этому окну.
// Когда окно-редактор закрывается или переходит к другому документу, право получает следующее окно.
// Список документов и настройки обновляются во всех окнах сразу.
// Без Web Locks (старые браузеры) каждое окно редактирует документ само, как раньше

function _bcPost(msg) {
  if (!_bc) return;
  try {
    _bc.postMessage(msg);
  } catch (e) {}
}

// Взаимоисключение между окнами (без Web Locks функция просто выполняется)
function _withLock(name, fn) {
  return _hasLocks ? navigator.locks.request(name, () => fn()) : fn();
}

// Изменение списка документов: свежая копия из IndexedDB → правка → запись → уведомление окон
async function updateDocIndex(mutate) {
  await _withLock('zmd-index', async () => {
    await loadDocIndex();
    mutate(docIndex);
    await persistDocIndex();
  });
  _bcPost({ type: 'index' });
}

// Изменение записи документа по свежей копии из IndexedDB; null — записи нет
function updateDocRecord(id, mutate) {
  return _withLock('zmd-rec-' + id, async () => {
    const data = await loadDocRecord(id);
    if (!data) return null;
    mutate(data);
    await persistDocRecord(id, data);
    return data;
  });
}

let _lockGen = 0; // поколение: запросы прежних поколений (до смены документа) не действуют
let _lockRelease = null; // освобождает удерживаемую блокировку
let _lockWait = null; // AbortController ожидания блокировки
let _takeover = null; // идёт передача права редактирования этому окну
let _lastBroadcast = null;
let _mirrorTimer = null;
let _docListStale = false;

function _lockName(id) {
  return 'zmd-doc-' + id;
}

// Запрос блокировки документа; onGranted(true/false) — получена ли она
function _lockRequest(id, gen, opts, onGranted) {
  navigator.locks
    .request(_lockName(id), opts, lock => {
      if (!lock) {
        onGranted(false);
        return undefined;
      }
      if (gen !== _lockGen) return undefined; // устаревший запрос — блокировка сразу освобождается
      return new Promise(release => {
        _lockRelease = release;
        onGranted(true);
      });
    })
    .catch(() => {
      // Ожидание отменено (смена документа) или блокировку отобрало другое окно (steal)
      if (gen !== _lockGen) return;
      if (opts.ifAvailable && !_lockRelease) {
        onGranted(false);
        return;
      }
      if (_lockRelease) {
        _lockRelease = null;
        _becomeViewer(id, gen);
      }
    });
}

// Отпускает блокировку текущего документа и отменяет ожидание; возвращает новое поколение
function _dropDocLock() {
  _lockGen++;
  if (_lockRelease) {
    const release = _lockRelease;
    _lockRelease = null;
    release();
  }
  if (_lockWait) {
    _lockWait.abort();
    _lockWait = null;
  }
  return _lockGen;
}

// Ожидание блокировки: окно станет редактором, когда её отпустит другое окно
function _waitDocLock(id, gen) {
  if (typeof AbortController !== 'function') return;
  const ac = new AbortController();
  _lockWait = ac;
  _lockRequest(id, gen, { signal: ac.signal }, () => {
    _lockWait = null;
    _becomeEditor(id, gen, null);
  });
}

// Открытие документа: true — это окно редактирует его, false — только просмотр
function _claimDocLock(id) {
  const gen = _dropDocLock();
  if (!_hasLocks) return Promise.resolve(true);
  return new Promise(resolve => {
    _lockRequest(id, gen, { ifAvailable: true }, ok => {
      if (!ok && gen === _lockGen) _waitDocLock(id, gen);
      resolve(ok);
    });
  });
}

// Режим просмотра: редактор только для чтения, полоса с кнопкой «Редактировать здесь»
function _setReadOnly(on) {
  docReadOnly = on;
  ed.readOnly = on;
  document.body.classList.toggle('doc-ro', on);
  const btn = document.getElementById('saveBtn');
  if (btn) btn.disabled = on;
  if (on) {
    clearTimeout(saveTimer);
    setSaveStatus('readonly');
  } else {
    scheduleAutosave();
  }
}

// Правки в режиме просмотра не выполняются: полоса над редактором коротко подсвечивается
function _roGuard() {
  if (!docReadOnly) return false;
  const bar = document.getElementById('roBar');
  if (bar) {
    bar.classList.remove('ro-flash');
    void bar.offsetWidth;
    bar.classList.add('ro-flash');
  }
  return true;
}

// Текст из другого окна: позиции прокрутки сохраняются, автосохранение не запускается
function _applyRemoteContent(text) {
  if (ed.value === text) return;
  const st = ed.scrollTop;
  const ps = pv.scrollTop;
  ed.value = text;
  _render(text);
  _invalidateScrollMap();
  ed.scrollTop = st;
  pv.scrollTop = ps;
  _expectScroll(ed);
  _expectScroll(pv);
}

// Окно-редактор передаёт текст окнам просмотра (не чаще раза в 120 мс)
function _broadcastContent(force) {
  if (!_bc || docReadOnly || !currentDocId) return;
  clearTimeout(_mirrorTimer);
  const send = () => {
    if (docReadOnly || !currentDocId) return;
    if (!force && ed.value === _lastBroadcast) return;
    _lastBroadcast = ed.value;
    _bcPost({ type: 'content', id: currentDocId, content: ed.value });
  };
  if (force) send();
  else _mirrorTimer = setTimeout(send, 120);
}

// Это окно стало редактором: текст — переданный прежним редактором или сохранённый
async function _becomeEditor(id, gen, handover) {
  if (gen !== _lockGen || id !== currentDocId) return;
  const data = await loadDocRecord(id);
  if (gen !== _lockGen || id !== currentDocId) return;
  let content = ed.value;
  let saved = ed.value;
  if (handover) {
    content = handover.content;
    saved = handover.saved;
  } else if (data) {
    content = data.content;
    saved = data.content;
  }
  if (data && currentDocMeta) currentDocMeta.name = data.name;
  _applyRemoteContent(content);
  _savedContent = saved;
  _lastBroadcast = null;
  _setReadOnly(false);
}

// Право редактирования ушло в другое окно: просмотр и ожидание блокировки
function _becomeViewer(id, gen) {
  if (gen !== _lockGen || id !== currentDocId) return;
  clearTimeout(saveTimer);
  clearTimeout(_mirrorTimer);
  _setReadOnly(true);
  _waitDocLock(id, gen);
}

// Кнопка «Редактировать здесь»: редактор передаёт текст (с несохранёнными изменениями) и
// отпускает блокировку. Если окно-редактор не отвечает (например, заморожено), блокировка отбирается
function takeOverDoc() {
  if (!docReadOnly || !currentDocId || !_hasLocks) return;
  const id = currentDocId;
  const gen = _dropDocLock();
  let gotHandover;
  const handover = new Promise(resolve => (gotHandover = resolve));
  _takeover = { id, resolve: gotHandover };
  let granted = false;
  const onGranted = async ok => {
    if (!ok || granted || gen !== _lockGen) return;
    granted = true;
    clearTimeout(timer);
    _lockWait = null;
    // Сообщение о передаче может прийти чуть позже самой блокировки
    const h = await Promise.race([handover, new Promise(r => setTimeout(() => r(null), 400))]);
    _takeover = null;
    _becomeEditor(id, gen, h);
  };
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  _lockWait = ac;
  _lockRequest(id, gen, ac ? { signal: ac.signal } : {}, onGranted);
  _bcPost({ type: 'takeover', id });
  const timer = setTimeout(() => {
    if (granted || gen !== _lockGen) return;
    if (ac) ac.abort();
    _lockWait = null;
    _lockRequest(id, gen, { steal: true }, onGranted);
  }, 1500);
}

// Другое окно просит право редактирования: передаём текст и становимся окном просмотра
function _handOver() {
  const id = currentDocId;
  clearTimeout(saveTimer);
  clearTimeout(_mirrorTimer);
  _bcPost({ type: 'handover', id, content: ed.value, saved: _savedContent });
  const gen = _dropDocLock();
  _setReadOnly(true);
  _waitDocLock(id, gen);
}

// Документ открыт для редактирования в другом окне (удалять его нельзя)
async function _docLockedElsewhere(id) {
  if (!_hasLocks || typeof navigator.locks.query !== 'function') return false;
  if (id === currentDocId && !docReadOnly) return false;
  try {
    const state = await navigator.locks.query();
    return (state.held || []).some(l => l.name === _lockName(id));
  } catch (e) {
    return false;
  }
}

// Список документов изменён в другом окне: обновляем его здесь
async function _onRemoteIndex() {
  await loadDocIndex();
  if (currentDocId && !docIndex.some(d => d.id === currentDocId)) {
    // Текущий документ удалён в другом окне
    const next = [...docIndex].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (next) {
      await switchToDoc(next.id);
      return;
    }
  }
  const item = docIndex.find(d => d.id === currentDocId);
  if (item && currentDocMeta) currentDocMeta.name = item.name;
  // Имя документа сейчас редактируется в списке — обновим список после ввода
  const active = document.activeElement;
  if (active && active.classList && active.classList.contains('doc-item-name')) {
    _docListStale = true;
    return;
  }
  renderDocList();
}

if (_bc) {
  _bc.onmessage = e => {
    const m = e.data || {};
    if (m.type === 'content') {
      if (docReadOnly && m.id === currentDocId) _applyRemoteContent(m.content);
    } else if (m.type === 'hello') {
      // Новое окно открыло документ для просмотра — отправляем ему текущий текст
      if (!docReadOnly && m.id === currentDocId) _broadcastContent(true);
    } else if (m.type === 'takeover') {
      if (!docReadOnly && m.id === currentDocId && _lockRelease) _handOver();
    } else if (m.type === 'handover') {
      if (_takeover && m.id === _takeover.id) _takeover.resolve(m);
    } else if (m.type === 'index') {
      _onRemoteIndex();
    } else if (m.type === 'settings') {
      loadSettings().then(() => scheduleAutosave());
    }
  };
}

// Несохранённые изменения при уходе от документа: Сохранить / Не сохранять / Отмена
function _askUnsaved() {
  return new Promise(resolve => {
    const overlay = document.getElementById('unsavedOverlay');
    const modal = document.getElementById('unsavedModal');
    const btns = {
      save: document.getElementById('unsavedSaveBtn'),
      discard: document.getElementById('unsavedDiscardBtn'),
      cancel: document.getElementById('unsavedCancelBtn')
    };
    document.getElementById('unsavedMsg').textContent = tr('unsavedMsg');
    btns.save.textContent = tr('unsavedSave');
    btns.discard.textContent = tr('unsavedDiscard');
    btns.cancel.textContent = tr('unsavedCancel');
    overlay.classList.add('open');
    modal.classList.add('open');
    _fitDialogButtons(modal);
    const handlers = {};
    const done = result => {
      overlay.classList.remove('open');
      modal.classList.remove('open');
      Object.keys(btns).forEach(k => btns[k].removeEventListener('click', handlers[k]));
      overlay.removeEventListener('click', handlers.cancel);
      document.removeEventListener('keydown', onKey, true);
      resolve(result);
    };
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        done('cancel');
      } else if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'd' || e.key === 'D' || e.code === 'KeyD')) {
        // ⌘D / Ctrl+D — «Не сохранять», как в стандартном окне macOS
        e.preventDefault();
        e.stopPropagation();
        done('discard');
      }
    };
    Object.keys(btns).forEach(k => {
      handlers[k] = () => done(k);
      btns[k].addEventListener('click', handlers[k]);
    });
    overlay.addEventListener('click', handlers.cancel);
    document.addEventListener('keydown', onKey, true);
    btns.save.focus();
  });
}

// Переход к другому документу: при автосохранении — сохранить; без него — спросить.
// false — пользователь отменил переход
async function confirmLeaveDoc() {
  clearTimeout(scrollSaveTimer);
  if (!currentDocId || docReadOnly) return true;
  if (ed.value === _savedContent) {
    clearTimeout(saveTimer);
    return true;
  }
  if (appSettings.autoSave) {
    await flushCurrentDocSave();
    return true;
  }
  const choice = await _askUnsaved();
  if (choice === 'cancel') return false;
  if (choice === 'save') await saveNow();
  return true;
}

// Закрытие окна: без автосохранения браузер предупреждает о несохранённых изменениях
window.addEventListener('beforeunload', e => {
  if (docReadOnly || !currentDocId || appSettings.autoSave || ed.value === _savedContent) return;
  e.preventDefault();
  e.returnValue = '';
});
// С автосохранением изменения последних секунд записываются при закрытии окна
// (напрямую: ждать блокировку между окнами при выгрузке страницы нельзя)
window.addEventListener('pagehide', () => {
  if (docReadOnly || !currentDocId || !appSettings.autoSave || ed.value === _savedContent) return;
  clearTimeout(saveTimer);
  try {
    persistDocRecord(currentDocId, {
      name: (currentDocMeta && currentDocMeta.name) || untitledDocName(),
      content: ed.value,
      fontSizes: { ...fontSizes },
      scrollEd: ed.scrollTop,
      scrollPv: pv.scrollTop
    }).catch(() => {});
    _savedContent = ed.value;
  } catch (e) {}
});

// ---------- Синхронная прокрутка редактора и превью ----------
// Вместо пропорции (из-за картинок, диаграмм и формул высоты блоков в превью и в редакторе разные)
// сопоставляем блоки исходника с блоками превью и выравниваем по ним: строка начала блока
// в редакторе ↔ верх того же блока в превью, между опорными точками — линейно.

// Блоки верхнего уровня в исходнике: [{ line, type }]
function _scanSourceBlocks(text) {
  const lines = text.split('\n');
  const blocks = [];
  const isFence = l => /^\s{0,3}(`{3,}|~{3,})/.exec(l);
  const isHeading = l => /^\s{0,3}#{1,6}(\s|$)/.test(l);
  const isHr = l => /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l);
  const isList = l => /^\s{0,3}([-*+]|\d{1,9}[.)])\s+\S/.test(l);
  const isQuote = l => /^\s{0,3}>/.test(l);
  const isPb = l => /^ {0,3}\\(?:newpage|pagebreak)[ \t]*$/.test(l);
  const isTableSep = l => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$|^\s*\|\s*:?-+:?\s*\|\s*$/.test(l);
  let i = 0;
  let prevBlank = true;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) {
      prevBlank = true;
      i++;
      continue;
    }
    const start = i;
    let type = 'p';
    let m;
    if (isPb(l)) {
      type = 'pb';
      i++;
    } else if ((m = isFence(l))) {
      const dk = /^\s*(?:`{3,}|~{3,})\s*(mermaid|tikz|math)\s*$/.exec(l);
      type = dk ? (dk[1] === 'math' ? 'p' : dk[1]) : 'pre';
      const close = new RegExp('^\\s{0,3}' + (m[1][0] === '`' ? '`' : '~') + '{' + m[1].length + ',}\\s*$');
      let k = i + 1;
      while (k < lines.length && !close.test(lines[k])) k++;
      if (k >= lines.length) {
        type = 'p';
        i++;
      } else {
        i = k + 1;
      }
    } else if (/^\s*:::table/.test(l)) {
      let k = i + 1;
      while (k < lines.length && !/^\s*:::\s*$/.test(lines[k])) k++;
      if (k >= lines.length) {
        i++;
      } else {
        type = 'table';
        i = k + 1;
      }
    } else if (/^\s*\$\$/.test(l)) {
      const rest = l.replace(/^\s*\$\$/, '');
      let k = i + 1;
      if (!rest.includes('$$')) while (k < lines.length && !/\$\$/.test(lines[k])) k++;
      i = k >= lines.length ? i + 1 : rest.includes('$$') ? i + 1 : k + 1;
    } else if (isHeading(l)) {
      type = 'h';
      i++;
    } else if (/^\s{0,3}(=+|-+)\s*$/.test(l) && !prevBlank && blocks.length && blocks[blocks.length - 1].type === 'p') {
      // Подчёркнутый заголовок: предыдущий абзац на самом деле заголовок
      blocks[blocks.length - 1].type = 'h';
      i++;
      prevBlank = false;
      continue;
    } else if (isHr(l)) {
      type = 'hr';
      i++;
    } else if (l.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      type = 'table';
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) i++;
    } else if (isQuote(l)) {
      type = 'quote';
      while (i < lines.length && lines[i].trim() && !isPb(lines[i])) i++;
    } else if (isList(l)) {
      type = 'list';
      // Список продолжается через пустые строки, пока идут пункты или вложенные строки
      while (i < lines.length) {
        if (lines[i].trim()) {
          if (isPb(lines[i])) break;
          i++;
          continue;
        }
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && (isList(lines[j]) || /^\s{2,}\S/.test(lines[j]))) i = j;
        else break;
      }
    } else if (/^\s*</.test(l)) {
      type = 'other';
      while (i < lines.length && lines[i].trim()) i++;
    } else {
      // Абзац: до пустой строки или до начала блока, который прерывает абзац
      i++;
      while (
        i < lines.length &&
        lines[i].trim() &&
        !isFence(lines[i]) &&
        !isHeading(lines[i]) &&
        !isQuote(lines[i]) &&
        !isPb(lines[i]) &&
        !(/^\s{0,3}(=+|-+)\s*$/.test(lines[i]))
      ) {
        i++;
      }
    }
    blocks.push({ line: start, type });
    prevBlank = false;
  }
  return blocks;
}

// Тип блока верхнего уровня в превью (в тех же обозначениях, что и _scanSourceBlocks)
function _previewBlockType(el) {
  const tag = el.tagName;
  if (/^H[1-6]$/.test(tag)) return 'h';
  if (tag === 'PRE') return 'pre';
  if (tag === 'HR') return 'hr';
  if (tag === 'TABLE') return 'table';
  if (tag === 'UL' || tag === 'OL') return 'list';
  if (tag === 'BLOCKQUOTE') return 'quote';
  if (tag === 'P' || tag === 'FIGURE') return 'p';
  if (el.classList.contains('mermaid-wrap')) return 'mermaid';
  if (el.classList.contains('tikz-wrap')) return 'tikz';
  if (el.classList.contains('zmd-pagebreak')) return 'pb';
  return 'other';
}

// Сопоставление блоков по типам (наибольшая общая подпоследовательность): пропуски и лишние
// блоки с одной из сторон не сдвигают остальные пары. Результат: [{ line, el }]
function _matchBlocks(src, els) {
  const n = src.length;
  const m = els.length;
  const types = els.map(_previewBlockType);
  if (!n || !m) return [];
  if (n * m > 4e6) {
    // Очень большой документ: попарно, пока типы совпадают
    const pairs = [];
    for (let k = 0; k < Math.min(n, m); k++) if (src[k].type === types[k]) pairs.push({ line: src[k].line, el: els[k] });
    return pairs;
  }
  const L = new Uint16Array((n + 1) * (m + 1));
  const at = (a, b) => a * (m + 1) + b;
  for (let a = n - 1; a >= 0; a--) {
    for (let b = m - 1; b >= 0; b--) {
      L[at(a, b)] =
        src[a].type === types[b] ? L[at(a + 1, b + 1)] + 1 : Math.max(L[at(a + 1, b)], L[at(a, b + 1)]);
    }
  }
  const pairs = [];
  let a = 0;
  let b = 0;
  while (a < n && b < m) {
    if (src[a].type === types[b]) {
      pairs.push({ line: src[a].line, el: els[b] });
      a++;
      b++;
    } else if (L[at(a + 1, b)] >= L[at(a, b + 1)]) a++;
    else b++;
  }
  return pairs;
}

// Вертикальные позиции строк редактора с учётом переноса длинных строк (через скрытую копию textarea)
let _edMirror = null;
function _editorLineTops(lineNums) {
  if (!_edMirror) {
    _edMirror = document.createElement('div');
    _edMirror.setAttribute('aria-hidden', 'true');
    document.body.appendChild(_edMirror);
  }
  const cs = getComputedStyle(ed);
  const props = [
    'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariantLigatures', 'fontFeatureSettings',
    'lineHeight', 'letterSpacing', 'wordSpacing', 'tabSize', 'textIndent', 'textTransform',
    'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'wordBreak', 'overflowWrap'
  ];
  const st = _edMirror.style;
  props.forEach(p => (st[p] = cs[p]));
  st.position = 'absolute';
  st.visibility = 'hidden';
  st.left = '-99999px';
  st.top = '0';
  st.whiteSpace = 'pre-wrap';
  st.boxSizing = 'content-box';
  st.border = '0';
  // Ширина строки — как у текста textarea (без полосы прокрутки)
  st.width = Math.max(0, ed.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) + 'px';
  const lines = ed.value.split('\n');
  const want = new Set(lineNums);
  const frag = document.createDocumentFragment();
  const marks = new Map();
  let buf = '';
  lines.forEach((l, i) => {
    if (want.has(i)) {
      if (buf) frag.appendChild(document.createTextNode(buf));
      buf = '';
      const s = document.createElement('span');
      marks.set(i, s);
      frag.appendChild(s);
    }
    buf += l + (i < lines.length - 1 ? '\n' : '');
  });
  if (buf) frag.appendChild(document.createTextNode(buf));
  _edMirror.replaceChildren(frag);
  const tops = new Map();
  marks.forEach((s, i) => tops.set(i, s.offsetTop));
  _edMirror.replaceChildren();
  return tops;
}

// Опорные точки [{ e, p }] — позиции прокрутки редактора и превью, при которых совпадают блоки.
// Пересчитываются лениво: после рендера, ввода, изменения размеров и загрузки шрифтов
let _syncMap = null;
function _invalidateScrollMap() {
  _syncMap = null;
}
function _buildScrollMap() {
  const eMax = Math.max(0, ed.scrollHeight - ed.clientHeight);
  const pMax = Math.max(0, pv.scrollHeight - pv.clientHeight);
  const points = [{ e: 0, p: 0 }];
  if (mo.style.display !== 'none') {
    const pairs = _matchBlocks(_scanSourceBlocks(ed.value), Array.from(mo.children));
    const tops = _editorLineTops(pairs.map(x => x.line));
    const pvTop = pv.getBoundingClientRect().top - pv.scrollTop;
    const edPad = parseFloat(getComputedStyle(ed).paddingTop) || 0;
    const pvPad = parseFloat(getComputedStyle(pv).paddingTop) || 0;
    pairs.forEach(({ line, el }) => {
      // Блок оказывается вверху видимой области: строка — под верхним отступом редактора,
      // блок — под верхним отступом превью (поле блока не учитываем)
      const e = tops.get(line) - edPad;
      const p = el.getBoundingClientRect().top - pvTop - pvPad;
      const last = points[points.length - 1];
      // Только возрастающие точки внутри диапазона прокрутки
      if (e > last.e + 0.5 && p > last.p + 0.5 && e < eMax && p < pMax) points.push({ e, p });
    });
  }
  // В конце обе панели внизу
  const last = points[points.length - 1];
  if (eMax > last.e && pMax > last.p) points.push({ e: eMax, p: pMax });
  return points;
}
// Переводит позицию прокрутки одной панели в позицию другой (кусочно-линейно между точками)
function _mapScroll(points, from, to, v) {
  if (points.length < 2) return 0;
  let k = 1;
  while (k < points.length - 1 && points[k][from] < v) k++;
  const a = points[k - 1];
  const b = points[k];
  const span = b[from] - a[from];
  const t = span > 0 ? Math.min(1, Math.max(0, (v - a[from]) / span)) : 0;
  return a[to] + (b[to] - a[to]) * t;
}

// Защита от «эха»: прокрутка, которую выставили мы сами, не должна прокручивать обратно
const _scrollExpect = new Map();
function _expectScroll(el) {
  _scrollExpect.set(el, el.scrollTop);
}
let _scrollDriver = ed;
let _scrollRaf = 0;
function _syncScrollNow() {
  _scrollRaf = 0;
  if (switchingDoc) return;
  const source = _scrollDriver;
  const target = source === ed ? pv : ed;
  // Скрытая панель (мобильный режим) — сопоставлять нечего
  if (!source.clientHeight || !target.clientHeight) return;
  if (!_syncMap) _syncMap = _buildScrollMap();
  const v = source === ed
    ? _mapScroll(_syncMap, 'e', 'p', source.scrollTop)
    : _mapScroll(_syncMap, 'p', 'e', source.scrollTop);
  if (Math.abs(target.scrollTop - v) < 1) return;
  target.scrollTop = v;
  // Запоминаем выставленное значение без чтения scrollTop (чтение заставило бы пересчитать раскладку)
  _scrollExpect.set(target, v);
}
function _scheduleScrollSync(driver) {
  if (driver) _scrollDriver = driver;
  if (!_scrollRaf) _scrollRaf = requestAnimationFrame(_syncScrollNow);
}
function _onPaneScroll(el) {
  const exp = _scrollExpect.get(el);
  _scrollExpect.delete(el);
  if (exp !== undefined && Math.abs(el.scrollTop - exp) < 1) return;
  _scheduleScrollSync(el);
}
ed.addEventListener('scroll', () => _onPaneScroll(ed));
pv.addEventListener('scroll', () => _onPaneScroll(pv));
// Изменился текст или раскладка — пересчитываем точки и выравниваем по панели, которую листали последней
// Набор текста: ведущая панель — редактор (превью подстраивается под него после рендера)
ed.addEventListener('input', () => {
  _scrollDriver = ed;
  _invalidateScrollMap();
});
// После изменения содержимого выравниваем с небольшой задержкой: при наборе текста точки
// пересчитываются один раз после паузы, а не на каждое нажатие
let _scrollResyncTimer = null;
// Старые браузеры без ResizeObserver / document.fonts: пересчёт по изменению размера окна
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => {
    _invalidateScrollMap();
    clearTimeout(_scrollResyncTimer);
    _scrollResyncTimer = setTimeout(() => _scheduleScrollSync(), 150);
  });
  ro.observe(ed);
  ro.observe(mo);
  ro.observe(pv);
} else {
  window.addEventListener('resize', () => {
    _invalidateScrollMap();
    _scheduleScrollSync();
  });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(_invalidateScrollMap);

var _render = render;
render = function (v) {
  _render(v);
  _invalidateScrollMap();
  scheduleAutosave();
};

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    saveNow();
  }
});

// Переключает приложение на другой сохранённый документ. Если документ уже редактируется
// в другом окне, здесь он открывается только для просмотра
async function switchToDoc(id) {
  const data = await loadDocRecord(id);
  if (!data) return false;
  switchingDoc = true;
  clearTimeout(saveTimer);
  clearTimeout(_mirrorTimer);
  await setCurrentDocId(id);
  currentDocMeta = { name: data.name };
  const editable = await _claimDocLock(id);
  ed.value = data.content;
  _savedContent = data.content;
  _lastBroadcast = null;
  fontSizes = { ...data.fontSizes };
  applyFontSizesToDOM();
  _render(data.content);
  _invalidateScrollMap();
  docReadOnly = !editable;
  _setReadOnly(!editable);
  if (editable) setSaveStatus('saved');
  // Окно просмотра получает текст с ещё не сохранёнными изменениями от окна-редактора
  else _bcPost({ type: 'hello', id });
  _aiPendingEdits = {};
  // У каждого разговора свои бэкенд и модель
  await _loadAiConversation();
  _applyAiSelection();
  _refreshAiChatPanel();
  requestAnimationFrame(() => {
    ed.scrollTop = data.scrollEd;
    pv.scrollTop = data.scrollPv;
    // Восстановленная позиция — не прокрутка пользователя
    _expectScroll(ed);
    _expectScroll(pv);
    switchingDoc = false;
  });
  renderDocList();
  return true;
}

// Переименовывает документ
async function renameDoc(id, newName) {
  const name = newName.trim();
  if (!name) return;
  const data = await updateDocRecord(id, d => {
    d.name = name;
  });
  if (!data) return;
  await updateDocIndex(list => {
    const item = list.find(d => d.id === id);
    if (item) item.name = name;
  });
  if (id === currentDocId && currentDocMeta) {
    currentDocMeta.name = name;
  }
  _docListStale = false;
  renderDocList();
}

// Отрисовывает список документов в панели управления документами
function renderDocList() {
  const listEl = document.getElementById('docList');
  if (!listEl) return;
  const t = LANGS[currentLang] || LANGS['en'];
  if (!docIndex.length) {
    listEl.innerHTML = `<div class="doc-item-empty" data-i18n="docsEmpty">${t.docsEmpty || 'No documents yet'}</div>`;
    return;
  }
  const sorted = [...docIndex].sort((a, b) => b.updatedAt - a.updatedAt);
  listEl.innerHTML = sorted
    .map(d => {
      const active = d.id === currentDocId ? ' active' : '';
      const dateStr = new Date(d.updatedAt).toLocaleString();
      return `
      <div class="doc-item${active}" data-id="${d.id}" onclick="onDocItemClick(event,'${d.id}')">
        <div class="doc-item-main">
          <input class="doc-item-name" value="${escapeAttr(d.name)}"
            onclick="event.stopPropagation()"
            onkeydown="onDocNameKeydown(event,'${d.id}')"
            onblur="onDocNameBlur(event,'${d.id}')">
          <div class="doc-item-meta">${dateStr}</div>
        </div>
        <div class="doc-item-actions">
          <button class="doc-item-btn del" data-i18n-title="docsDelete" title="${escapeAttr(t.docsDelete || 'Delete')}" onclick="onDocDeleteClick(event,'${d.id}')">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h10M6.5 4V2.5h3V4M4.5 4l.5 9.5a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1L11.5 4"/></svg>
          </button>
        </div>
      </div>`;
    })
    .join('');
}

async function onDocItemClick(event, id) {
  if (id === currentDocId) {
    closeDocsPanel();
    return;
  }
  if (!(await confirmAiNav())) return;
  if (!(await confirmLeaveDoc())) return;
  await switchToDoc(id);
  closeDocsPanel();
}

function onDocNameKeydown(event, id) {
  if (event.key === 'Enter') {
    event.preventDefault();
    event.target.blur();
  }
  if (event.key === 'Escape') {
    // Esc отменяет только переименование, панель документов остаётся открытой
    event.stopPropagation();
    const item = docIndex.find(d => d.id === id);
    event.target.value = item ? item.name : '';
    event.target.blur();
  }
}
function onDocNameBlur(event, id) {
  const item = docIndex.find(d => d.id === id);
  const val = event.target.value.trim();
  if (!val) {
    event.target.value = item ? item.name : '';
    return;
  }
  if (item && val === item.name) {
    // Пока имя редактировалось, список изменили в другом окне
    if (_docListStale) {
      _docListStale = false;
      renderDocList();
    }
    return;
  }
  renameDoc(id, val);
}

async function onDocDeleteClick(event, id) {
  event.stopPropagation();
  const t = LANGS[currentLang] || LANGS['en'];
  await loadDocIndex();
  if (docIndex.length <= 1) {
    await showErrorModal(t.docsCantDeleteLast || 'You must have at least one document.', t.docsDelete);
    return;
  }
  // Документ, который редактируется в другом окне, удалить нельзя
  if (await _docLockedElsewhere(id)) {
    showErrorModal(tr('docsDeleteLocked'));
    return;
  }
  const name = (docIndex.find(d => d.id === id) || {}).name || '';
  const ok = await showConfirmModal(t.docsConfirmDelete || 'Delete this document? This cannot be undone.', {
    title: name,
    ok: t.docsDelete,
    danger: true
  });
  if (!ok) return;
  if (!(await confirmAiNav())) return;
  if (id === currentDocId) {
    // Отложенное сохранение не должно вернуть удалённую запись
    clearTimeout(saveTimer);
    clearTimeout(scrollSaveTimer);
    _savedContent = ed.value;
  }
  await removeDocRecord(id);
  await _deleteAiConversation(id);
  await updateDocIndex(list => {
    const i = list.findIndex(d => d.id === id);
    if (i >= 0) list.splice(i, 1);
  });
  if (id === currentDocId) {
    const next = [...docIndex].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (next) await switchToDoc(next.id);
  } else {
    renderDocList();
  }
}

async function onNewDocClick() {
  if (!(await confirmAiNav())) return;
  if (!(await confirmLeaveDoc())) return;
  const id = await createNewDoc();
  await switchToDoc(id);
}

function toggleDocsPanel() {
  const overlay = document.getElementById('docsOverlay');
  const modal = document.getElementById('docsModal');
  const isOpen = modal.classList.contains('open');
  if (isOpen) {
    closeDocsPanel();
  } else {
    renderDocList();
    overlay.classList.add('open');
    modal.classList.add('open');
    document.getElementById('docsBtn').style.color = 'var(--gb)';
  }
}
function closeDocsPanel() {
  document.getElementById('docsOverlay').classList.remove('open');
  document.getElementById('docsModal').classList.remove('open');
  document.getElementById('docsBtn').style.color = '';
}

// Инициализация при запуске: загружает документы, открывает последний документ
async function initDocuments() {
  await loadDocIndex();

  if (!docIndex.length) {
    const id = await createNewDoc();
    await setCurrentDocId(id);
  }

  let curId = await getStoredCurrentDocId();
  if (!curId || !docIndex.some(d => d.id === curId)) {
    curId = [...docIndex].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id;
  }
  await switchToDoc(curId);
}

// Promise завершения инициализации: нужен, чтобы файлы из ОС открывались только после загрузки документов
const appReady = (async function initSave() {
  // Этапы запуска отображаются на экране загрузки (ZmdBoot — скрипт в ZlotyMD.html)
  const bootStage = (part, key) => window.ZmdBoot && ZmdBoot.stage(part, key);
  bootStage(0.05, 'lang');
  await loadLangSetting();
  bootStage(0.35, 'settings');
  await loadSettings();
  bootStage(0.5, 'ai');
  await _loadAiModelsCaches();
  bootStage(0.6, 'docs');
  await initDocuments();
  bootStage(1, 'styles');
})();
// Потребитель очереди запуска регистрируем сразу, чтобы не пропустить файлы, переданные при старте
initLaunchQueue();

// Обрабатывает пользовательские расширенные таблицы (:::table) при рендеринге
function _processCustomTables(v) {
  return v.replace(/^[ \t]*:::table([^\n]*)\n([\s\S]*?)^[ \t]*:::[ \t]*$/gm, (_, opts, body) => {
    const stripe = /stripe/.test(opts) ? ' stripe' : '';
    const border = /border/.test(opts) ? ' border' : '';
    const lines = body
      .trim()
      .split('\n')
      .filter(l => l.trim().startsWith('|'));
    if (!lines.length) return _;
    const parseRow = (line, tag) => {
      const cells = line.split('|').slice(1, -1);
      return cells
        .map(cell => {
          const m = cell.match(/^([\s\S]*?)\{([^}]*)\}(.*)$/);
          let content = cell.trim();
          let classes = '';
          let extra = '';
          if (m) {
            content = (m[1] + m[3]).trim();
            const attrs = m[2].trim();
            if (/bg=b/.test(attrs)) classes += ' bg-b';
            if (/bg=r/.test(attrs)) classes += ' bg-r';
            if (/bg=y/.test(attrs)) classes += ' bg-y';
            if (/bg=g/.test(attrs)) classes += ' bg-g';
            if (/ac/.test(attrs)) classes += ' ac';
            if (/ar/.test(attrs)) classes += ' ar';
            if (/al/.test(attrs)) classes += ' al';
            if (/fw/.test(attrs)) classes += ' fw';
            const cs = attrs.match(/col=(\d+)/);
            const rs = attrs.match(/row=(\d+)/);
            if (cs) extra += ` colspan="${cs[1]}"`;
            if (rs) extra += ` rowspan="${rs[1]}"`;
          }
          const cls = classes.trim() ? ` class="${classes.trim()}"` : '';
          return `<${tag}${cls}${extra}>${content}</${tag}>`;
        })
        .join('');
    };
    const [header, ...rows] = lines;
    const thead = `<thead><tr>${parseRow(header, 'th')}</tr></thead>`;
    const tbody = `<tbody>${rows.map(r => `<tr>${parseRow(r, 'td')}</tr>`).join('')}</tbody>`;
    return `<table class="ztbl${stripe}${border}">${thead}${tbody}</table>`;
  });
}

// Открывает диалог вставки пользовательской таблицы
function openTblDialog() {
  document.getElementById('tblOverlay').classList.add('open');
  document.getElementById('tblCols').focus();
}
function closeTblDialog() {
  document.getElementById('tblOverlay').classList.remove('open');
}
// Вставляет сформированную таблицу в редактор
function insertCustomTable() {
  if (_roGuard()) return;
  const cols = Math.max(1, Math.min(10, parseInt(document.getElementById('tblCols').value) || 3));
  const rows = Math.max(1, Math.min(20, parseInt(document.getElementById('tblRows').value) || 3));
  const stripe = document.getElementById('tblStripe').checked ? ' stripe' : '';
  const border = document.getElementById('tblBorder').checked ? ' border' : '';
  const th = LANGS[currentLang]?.tblHeaderDefault || 'Header';
  const tc = LANGS[currentLang]?.tblCellDefault || 'Cell';
  const hdr = '| ' + Array.from({ length: cols }, (_, i) => `${th}${i + 1}`).join(' | ') + ' |';
  const dataRows = Array.from(
    { length: rows },
    (_, r) =>
      '| ' + Array.from({ length: cols }, (_, c) => `${tc}${r + 1}-${c + 1}`).join(' | ') + ' |'
  );
  const snippet = `:::table${stripe}${border}\n${hdr}\n${dataRows.join('\n')}\n:::\n`;
  const { s, e } = { s: ed.selectionStart, e: ed.selectionEnd };
  ed.value = ed.value.slice(0, s) + snippet + ed.value.slice(e);
  ed.selectionStart = ed.selectionEnd = s + snippet.length;
  ed.focus();
  render(ed.value);
  closeTblDialog();
}

// Формирует дополнительную инструкцию для ИИ в режиме редактирования выделенного текста
function _aiEditDirective() {
  return '\n\nIMPORTANT: You are editing a specific piece of text, not chatting. Output ONLY the rewritten replacement text — no preamble, no explanation, no surrounding quotes or code fences, no meta-commentary before or after. Preserve the original language, tone, and Markdown formatting unless the instruction explicitly asks to change them.';
}
// Формирует системный промпт для ИИ-ассистента
function _aiSystem(isEdit) {
  let base = (LANGS[currentLang] || LANGS['en']).aiSystemPrompt;
  // Справочник синтаксиса редактора (js/ai-prompt.js): KaTeX, Mermaid, TikZ и расширения Złoty MD
  if (typeof zmdAiSyntaxGuide === 'function') base += zmdAiSyntaxGuide({ htmlRendering: appSettings.htmlRendering });
  return isEdit ? base + _aiEditDirective() : base;
}

let _aiConvHistory = [];


let _aiPendingAttachments = [];

const AI_MAX_ATTACHMENTS = 6;

let _aiResponding = false;
let _aiAbortController = null;

function confirmAiNav() {
  if (!_aiResponding) return Promise.resolve(true);
  return new Promise(resolve => {
    const overlay = document.getElementById('aiNavOverlay');
    const modal = document.getElementById('aiNavModal');
    const msgEl = document.getElementById('aiNavMsg');
    const yesBtn = document.getElementById('aiNavYesBtn');
    const noBtn = document.getElementById('aiNavNoBtn');
    const t = LANGS[currentLang] || LANGS['en'];
    msgEl.textContent = t.aiNavWarning;
    // Кнопки называют действие («Уйти» / «Отмена»), а не «Да» / «Нет» (Apple HIG)
    yesBtn.textContent = t.aiNavYes;
    noBtn.textContent = tr('unsavedCancel');
    overlay.classList.add('open');
    modal.classList.add('open');
    // Действие теряет ответ ИИ — фокус (и Enter) на безопасной кнопке «Отмена»
    noBtn.focus();
    const cleanup = result => {
      overlay.classList.remove('open');
      modal.classList.remove('open');
      yesBtn.removeEventListener('click', onYes);
      noBtn.removeEventListener('click', onNo);
      overlay.removeEventListener('click', onNo);
      document.removeEventListener('keydown', onKey, true);
      resolve(result);
    };
    const onYes = () => cleanup(true);
    const onNo = () => cleanup(false);
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cleanup(false);
      }
    };
    yesBtn.addEventListener('click', onYes);
    noBtn.addEventListener('click', onNo);
    overlay.addEventListener('click', onNo);
    document.addEventListener('keydown', onKey, true);
  });
}

function setAiResponding(state) {
  _aiResponding = state;
  const btn = document.getElementById('aiSendBtn');
  if (!btn) return;
  if (state) {
    btn.classList.add('ai-send-stop');
    btn.innerHTML =
      '<svg viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.5"/></svg>';
  } else {
    btn.classList.remove('ai-send-stop');
    btn.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14.4 1.6 1.9 6.6a.55.55 0 0 0-.02 1l4.9 2.24 2.24 4.9a.55.55 0 0 0 1-.02z"/><path d="M14.4 1.6 6.8 9.84"/></svg>';
  }
}

function onAiSendBtnClick() {
  if (_aiResponding) {
    if (_aiAbortController) _aiAbortController.abort();
    return;
  }
  sendAi();
}

window.addEventListener('beforeunload', e => {
  if (!_aiResponding) return;
  e.preventDefault();
  e.returnValue = '';
});
const AI_MAX_BINARY_SIZE = 10 * 1024 * 1024; // изображения/PDF — до 10 МБ
const AI_MAX_TEXT_SIZE = 2 * 1024 * 1024; // текстовые файлы — до 2 МБ

const AI_TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'mdx', 'csv', 'tsv', 'json', 'js', 'ts', 'jsx', 'tsx',
  'py', 'html', 'htm', 'css', 'scss', 'xml', 'yaml', 'yml', 'log', 'ini', 'conf',
  'sh', 'c', 'cpp', 'h', 'java', 'go', 'rs', 'rb', 'php', 'sql', 'tex', 'bib'
]);

function _aiFileKind(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) {
    return 'image';
  }
  if (file.type === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (
    file.type.startsWith('text/') ||
    file.type === 'application/json' ||
    AI_TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return null;
}

function _aiFormatSize(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  if (bytes >= 1024) return Math.round(bytes / 1024) + ' KB';
  return bytes + ' B';
}

function _readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}


async function _addAiAttachment(file) {
  const t = LANGS[currentLang] || LANGS['en'];
  if (!_currentAiModelSupportsAttach()) return;
  if (_aiPendingAttachments.length >= AI_MAX_ATTACHMENTS) {
    _aiAddMsg(t.aiTooManyFiles.replace('{max}', AI_MAX_ATTACHMENTS), 'thinking', null, 'warn');
    return;
  }
  const kind = _aiFileKind(file);
  if (!kind) {
    _aiAddMsg(t.aiUnsupportedFile.replace('{name}', file.name), 'thinking', null, 'warn');
    return;
  }
  const maxSize = kind === 'text' ? AI_MAX_TEXT_SIZE : AI_MAX_BINARY_SIZE;
  if (file.size > maxSize) {
    _aiAddMsg(
      t.aiFileTooLarge.replace('{name}', file.name).replace('{max}', _aiFormatSize(maxSize)),
      'thinking',
      null,
      'warn'
    );
    return;
  }
  try {
    let data, mediaType;
    if (kind === 'text') {
      // Та же автоматическая проверка кодировки, что и при открытии файла
      data = await readTextFile(file);
      if (data === null) return;
      mediaType = 'text/plain';
    } else {
      const dataUrl = await _readFileAsDataURL(file);
      const m = /^data:([^;]+);base64,([\s\S]*)$/.exec(dataUrl || '');
      mediaType = (m && m[1]) || file.type || (kind === 'pdf' ? 'application/pdf' : 'image/png');
      data = m ? m[2] : '';
    }
    _aiPendingAttachments.push({
      id: 'f' + Date.now() + Math.random().toString(36).slice(2),
      name: file.name,
      size: file.size,
      kind,
      mediaType,
      data
    });
    _renderAiPendingAttachments();
  } catch (_) {
    _aiAddMsg(t.aiFileReadError.replace('{name}', file.name), 'thinking', null, 'warn');
  }
}

async function handleAiFileSelect(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  for (const file of files) {
    await _addAiAttachment(file);
  }
}

async function handleAiInputPaste(event) {
  const items = Array.from(event.clipboardData?.items || []);
  const files = items
    .filter(it => it.kind === 'file')
    .map(it => it.getAsFile())
    .filter(Boolean);
  if (!files.length) return;
  event.preventDefault();
  for (const file of files) {
    await _addAiAttachment(file);
  }
}

function handleAiDragOver(event) {
  event.preventDefault();
  if (!_currentAiModelSupportsAttach()) return;
  document.getElementById('aiPanel')?.classList.add('ai-dragover');
}
function handleAiDragLeave(event) {
  if (event.target.id === 'aiPanel') {
    document.getElementById('aiPanel')?.classList.remove('ai-dragover');
  }
}
async function handleAiDrop(event) {
  event.preventDefault();
  document.getElementById('aiPanel')?.classList.remove('ai-dragover');
  const files = Array.from(event.dataTransfer?.files || []);
  for (const file of files) {
    await _addAiAttachment(file);
  }
}

function removeAiAttachment(id) {
  _aiPendingAttachments = _aiPendingAttachments.filter(a => a.id !== id);
  _renderAiPendingAttachments();
}

function _clearAiAttachments() {
  _aiPendingAttachments = [];
  _renderAiPendingAttachments();
}

function _buildAiAttachmentChip(a, removable) {
  const t = LANGS[currentLang] || LANGS['en'];
  const chip = document.createElement('div');
  chip.className = 'ai-chip';
  if (a.kind === 'image') {
    const img = document.createElement('img');
    img.className = 'ai-chip-thumb';
    img.src = `data:${a.mediaType};base64,${a.data}`;
    img.alt = a.name;
    chip.appendChild(img);
  } else {
    const icon = document.createElement('span');
    icon.className = 'ai-chip-icon ' + (a.kind === 'pdf' ? 'pdf' : 'txt');
    icon.innerHTML = a.kind === 'pdf' ? ZI.filePdf : ZI.fileText;
    chip.appendChild(icon);
  }
  const nameSpan = document.createElement('span');
  nameSpan.className = 'ai-chip-name';
  nameSpan.textContent = a.name;
  nameSpan.title = `${a.name} (${_aiFormatSize(a.size || 0)})`;
  chip.appendChild(nameSpan);
  if (removable) {
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'ai-chip-rm';
    rm.title = t.aiRemoveFileTitle;
    rm.setAttribute('data-i18n-title', 'aiRemoveFileTitle');
    rm.innerHTML = ZI.remove;
    rm.onclick = () => removeAiAttachment(a.id);
    chip.appendChild(rm);
  }
  return chip;
}

function _renderAiPendingAttachments() {
  const wrap = document.getElementById('aiAttachments');
  if (!wrap) return;
  wrap.innerHTML = '';
  if (!_aiPendingAttachments.length) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = 'flex';
  _aiPendingAttachments.forEach(a => wrap.appendChild(_buildAiAttachmentChip(a, true)));
}

function _aiBuildAnthropicContent(text, attachments) {
  if (!attachments || !attachments.length) return text;
  const blocks = attachments.map(a => {
    if (a.kind === 'image') {
      return { type: 'image', source: { type: 'base64', media_type: a.mediaType, data: a.data } };
    }
    if (a.kind === 'pdf') {
      return {
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: a.data },
        title: a.name
      };
    }
    return {
      type: 'document',
      source: { type: 'text', media_type: 'text/plain', data: a.data },
      title: a.name
    };
  });
  if (text) blocks.push({ type: 'text', text });
  return blocks;
}

function _aiBuildGeminiParts(text, attachments) {
  const parts = [];
  (attachments || []).forEach(a => {
    if (a.kind === 'image' || a.kind === 'pdf') {
      parts.push({ inlineData: { mimeType: a.mediaType, data: a.data } });
    } else {
      parts.push({ text: `[Attached file: ${a.name}]\n\`\`\`\n${a.data}\n\`\`\`` });
    }
  });
  if (text) parts.push({ text });
  return parts;
}

// Префикс ключа разговора с ИИ — свой разговор для каждого документа:
// { backend, models: { бэкенд: модель }, history: [...] }
const AI_CONV_PREFIX = 'zmd_ai_conv_';

// Загружает разговор текущего документа: историю, бэкенд и выбранные модели.
// У документа без сохранённого разговора остаются бэкенд и модели, выбранные сейчас
async function _loadAiConversation() {
  _aiConvHistory = [];
  if (!currentDocId) return;
  let conv = null;
  try {
    conv = JSON.parse((await idbGet(AI_CONV_PREFIX + currentDocId)) || 'null');
  } catch (_) {}
  if (conv) {
    _aiConvHistory = conv.history;
    AI_BACKEND = conv.backend;
    _aiModelChoice = { ...conv.models };
  } else {
    // Копия: выбор в этом разговоре не должен менять объект предыдущего
    _aiModelChoice = { ..._aiModelChoice };
  }
  AI_MODEL = _pickAiModel();
}
// Сохраняет разговор текущего документа (история + бэкенд + выбранные модели)
async function _saveAiConversation() {
  if (!currentDocId) return;
  try {
    await idbSet(
      AI_CONV_PREFIX + currentDocId,
      JSON.stringify({ backend: AI_BACKEND, models: _aiModelChoice, history: _aiConvHistory })
    );
  } catch (_) {}
}
// Удаляет сохранённый разговор с ИИ для указанного документа
async function _deleteAiConversation(docId) {
  try {
    await idbDelete(AI_CONV_PREFIX + docId);
  } catch (_) {}
}

// Перерисовывает панель чата ИИ: историю текущего документа или приветствие, если её нет
function _refreshAiChatPanel() {
  const msgs = document.getElementById('aiMsgs');
  if (!msgs) return;
  const t = LANGS[currentLang] || LANGS['en'];
  msgs.innerHTML = '';
  if (_aiConvHistory.length) {
    _aiConvHistory.forEach(m => {
      const d = document.createElement('div');
      d.className = 'ai-bubble ' + (m.role === 'user' ? 'u' : 'a');
      if (m.attachments && m.attachments.length) {
        const row = document.createElement('div');
        row.className = 'ai-attachments';
        m.attachments.forEach(a => row.appendChild(_buildAiAttachmentChip(a, false)));
        d.appendChild(row);
      }
      if (m.text) {
        const textNode = document.createElement('div');
        textNode.style.whiteSpace = 'pre-wrap';
        textNode.textContent = m.text;
        d.appendChild(textNode);
      }
      msgs.appendChild(d);
    });
    msgs.scrollTop = msgs.scrollHeight;
  } else {
    const welcome = document.createElement('div');
    welcome.className = 'ai-bubble a';
    welcome.id = 'aiWelcomeMsg';
    welcome.setAttribute('data-i18n-html', 'aiWelcome');
    welcome.innerHTML = t.aiWelcome;
    msgs.appendChild(welcome);
    _updateAiWelcomeText();
  }
}

// Сбрасывает текущий диалог с ИИ-ассистентом (только для текущего документа)
async function resetAiConversation() {
  const t = LANGS[currentLang] || LANGS['en'];
  if (
    _aiConvHistory.length &&
    !(await showConfirmModal(t.aiResetConfirm, { title: t.aiResetBtnTitle, ok: t.aiResetConfirmBtn, danger: true }))
  )
    return;
  _aiConvHistory = [];
  _aiPendingEdits = {};
  // Очищается только переписка: бэкенд и модель этого разговора остаются
  await _saveAiConversation();
  _refreshAiChatPanel();
}

let _aiPendingEdits = {};
let _aiEditCounter = 0;

function _escDiffHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Вычисляет постронный (word-level) diff между старым и новым текстом (алгоритм LCS)
function _diffTokens(oldStr, newStr) {
  const tokenizeWords = s => s.match(/\s+|[^\s]+/g) || [];
  const tokenizeLines = s => s.match(/[^\n]*\n|[^\n]+$/g) || (s ? [s] : []);
  let a = tokenizeWords(oldStr),
    b = tokenizeWords(newStr);
  if (a.length * b.length > 250000) {
    a = tokenizeLines(oldStr);
    b = tokenizeLines(newStr);
  }
  if (a.length * b.length > 4000000) {
    const ops = [];
    if (oldStr) ops.push({ t: 'del', v: oldStr });
    if (newStr) ops.push({ t: 'add', v: newStr });
    return ops;
  }
  const n = a.length,
    m = b.length;
  const dp = new Array(n + 1);
  for (let i = 0; i <= n; i++) dp[i] = new Uint32Array(m + 1);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0,
    j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ t: 'eq', v: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ t: 'del', v: a[i] });
      i++;
    } else {
      ops.push({ t: 'add', v: b[j] });
      j++;
    }
  }
  while (i < n) {
    ops.push({ t: 'del', v: a[i] });
    i++;
  }
  while (j < m) {
    ops.push({ t: 'add', v: b[j] });
    j++;
  }
  const merged = [];
  for (const op of ops) {
    const last = merged[merged.length - 1];
    if (last && last.t === op.t) last.v += op.v;
    else merged.push({ t: op.t, v: op.v });
  }
  return merged;
}

// Преобразует операции diff в HTML-разметку с выделением вставок/удалений
function _renderDiffHtml(ops) {
  return ops
    .map(op => {
      const esc = _escDiffHtml(op.v);
      if (op.t === 'del') return `<del>${esc}</del>`;
      if (op.t === 'add') return `<ins>${esc}</ins>`;
      return esc;
    })
    .join('');
}

let _aiActiveModalEditId = null;

// Формирует карточку с предложением правки от ИИ (для последующего Accept/Reject)
function _aiOfferEdit(selS, selE, oldText, newText) {
  const t = LANGS[currentLang] || LANGS['en'];
  const id = 'e' + ++_aiEditCounter;
  _aiPendingEdits[id] = { s: selS, e: selE, oldText, newText };

  const msgs = document.getElementById('aiMsgs');
  const card = document.createElement('div');
  card.className = 'ai-bubble a';
  card.id = 'diffCard_' + id;
  card.innerHTML = `${ZI.edit}<span data-i18n="aiReviewEditMsg">${_escDiffHtml(t.aiReviewEditMsg)}</span> <button class="diff-open-btn" data-i18n="aiOpenReviewBtn" onclick="openDiffModal('${id}')">${_escDiffHtml(t.aiOpenReviewBtn)}</button>`;
  msgs.appendChild(card);
  msgs.scrollTop = msgs.scrollHeight;

  openDiffModal(id);
}

// Открывает модальное окно просмотра diff-предложения ИИ
function openDiffModal(id) {
  const edit = _aiPendingEdits[id];
  if (!edit) return;
  _aiActiveModalEditId = id;
  const ops = _diffTokens(edit.oldText, edit.newText);
  document.getElementById('diffmBody').innerHTML = _renderDiffHtml(ops);
  document.getElementById('diffmAcceptBtn').onclick = () => acceptAiEdit(id);
  document.getElementById('diffmRejectBtn').onclick = () => rejectAiEdit(id);
  document.getElementById('diffmOverlay').classList.add('open');
}

// Закрывает модальное окно просмотра diff
function closeDiffModal() {
  document.getElementById('diffmOverlay').classList.remove('open');
  _aiActiveModalEditId = null;
}

// key — ключ строки интерфейса (текст карточки меняется вместе с языком)
function _resolveDiffCard(id, key) {
  const card = document.getElementById('diffCard_' + id);
  const icon = key === 'aiEditApplied' ? 'check' : key === 'aiEditDiscarded' ? 'close' : 'warn';
  if (card) {
    card.classList.add('zi-' + icon);
    card.innerHTML = `${ZI[icon]}<span data-i18n="${key}">${_escDiffHtml(tr(key))}</span>`;
  }
  delete _aiPendingEdits[id];
  if (_aiActiveModalEditId === id) closeDiffModal();
}

// Принимает предложенную ИИ правку и применяет её к тексту редактора
function acceptAiEdit(id) {
  if (_roGuard()) return;
  const edit = _aiPendingEdits[id];
  if (!edit) return;
  let { s, e, oldText, newText } = edit;
  if (ed.value.slice(s, e) !== oldText) {
    const found = oldText ? ed.value.indexOf(oldText) : -1;
    if (found === -1) {
      _resolveDiffCard(id, 'aiEditStale');
      return;
    }
    s = found;
    e = found + oldText.length;
  }
  ed.value = ed.value.slice(0, s) + newText + ed.value.slice(e);
  ed.selectionStart = ed.selectionEnd = s + newText.length;
  ed.focus();
  render(ed.value);
  _resolveDiffCard(id, 'aiEditApplied');
}

// Отклоняет предложенную ИИ правку
function rejectAiEdit(id) {
  _resolveDiffCard(id, 'aiEditDiscarded');
}

// Сохраняет введённый пользователем API-ключ отдельно для текущего бэкенда (Claude/Gemini) в IndexedDB
async function saveApiKey() {
  const k = document.getElementById('aiKey').value.trim();
  if (!k) return;
  _aiKey = k;
  try {
    await idbSet('zmd_ai_key_' + AI_BACKEND, k);
  } catch (_) {}
  // Новый ключ может давать доступ к другим моделям — обновляем список сразу
  refreshAiModels(true);
  const btn = document.querySelector('.ai-ksave');
  // Временная подпись тоже через data-i18n — при смене языка она сразу переводится
  btn.innerHTML = _ziLabel('check', 'aiSavedBtn');
  setTimeout(() => {
    btn.innerHTML = `<span data-i18n="aiSaveBtn">${_escZi(tr('aiSaveBtn'))}</span>`;
  }, 1500);
}

// Открывает/закрывает боковую панель ИИ-ассистента
function toggleAiPanel() {
  const p = document.getElementById('aiPanel');
  const b = document.getElementById('aiToggleBtn');
  // Без сети панель нельзя открыть (закрыть можно всегда)
  if (_isOffline() && !p.classList.contains('open')) return;
  const open = p.classList.toggle('open');
  b.classList.toggle('on', open);
  _splitForAiPanel(open);
  if (open) document.getElementById('aiInput').focus();
  setTimeout(clampEpFlex, 260);
}

// При открытии ИИ-панели оставшаяся ширина делится между редактором и превью в золотой
// пропорции (61.8 : 38.2) — иначе редактор сохраняет ширину, а превью сжимается до минимума.
// При закрытии возвращается прежнее соотношение (в том числе заданное перетаскиванием).
let _epFlexBeforeAi = null;
function _splitForAiPanel(open) {
  const panes = document.getElementById('panes');
  if (!panes || window.matchMedia('(max-width: 768px)').matches) return;
  if (open) {
    _epFlexBeforeAi = eP.style.flex;
    const full = panes.getBoundingClientRect().width;
    const aiW = 300; // ширина .ai-panel.open в styles.css
    const available = full - aiW - _rzWidth();
    if (full <= 0 || available <= 0) return;
    const w = Math.max(200, available * 0.618);
    eP.style.flex = `0 0 ${((w / full) * 100).toFixed(3)}%`;
  } else if (_epFlexBeforeAi !== null) {
    eP.style.flex = _epFlexBeforeAi;
    _epFlexBeforeAi = null;
  }
}

// Проверяет, находится ли браузер в автономном режиме (без сети)
function _isOffline() {
  return navigator.onLine === false || _netReachable === false;
}

var _netReachable = true;
var _netProbing = false;
var _netProbeTimer = null;

function _setNetReachable(v) {
  if (v === _netReachable) return;
  _netReachable = v;
  updateAiOnlineState();
  _scheduleNetProbe();
}

async function _probeNetwork() {
  if (_netProbing) return;
  if (navigator.onLine === false) {
    _setNetReachable(false);
    return;
  }
  _netProbing = true;
  const host =
    AI_BACKEND === 'gemini'
      ? 'https://generativelanguage.googleapis.com/'
      : 'https://api.anthropic.com/';
  let ok = false;
  for (let i = 0; i < 2 && !ok; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      await fetch(host + '?_=' + Date.now(), {
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-store',
        signal: ctrl.signal
      });
      ok = true;
    } catch (_) {
      if (navigator.onLine === false) break;
    }
    clearTimeout(timer);
  }
  _netProbing = false;
  _setNetReachable(ok);
}

function _scheduleNetProbe() {
  clearTimeout(_netProbeTimer);
  _netProbeTimer = setTimeout(
    async () => {
      if (!document.hidden) await _probeNetwork();
      _scheduleNetProbe();
    },
    _netReachable ? 15000 : 4000
  );
}

// Включает или отключает функции ИИ в зависимости от состояния сети (вызывается при online/offline)
function updateAiOnlineState() {
  const offline = _isOffline();
  const t = LANGS[currentLang] || LANGS['en'];
  document.body.classList.toggle('is-offline', offline);

  // Кнопка открытия панели: aria-disabled вместо disabled, чтобы подсказка (title) оставалась видимой
  const btn = document.getElementById('aiToggleBtn');
  if (btn) {
    btn.classList.toggle('ai-offline', offline);
    btn.setAttribute('aria-disabled', offline ? 'true' : 'false');
    btn.title = offline ? t.aiOfflineTitle : t.aiBtnTitle;
  }

  if (offline) {
    // Прерываем текущий запрос и закрываем панель
    if (_aiAbortController) _aiAbortController.abort();
    const p = document.getElementById('aiPanel');
    if (p && p.classList.contains('open')) toggleAiPanel();
  }

  // Элементы панели, которым нужна сеть
  const netSelectors = [
    '#aiInput',
    '#aiSendBtn',
    '#aiKey',
    '#aiKsaveBtn',
    '#aiBackendSelect',
    '#aiModelSelect',
    '#aiModelsRefreshBtn',
    '.ai-preset'
  ];
  document.querySelectorAll(netSelectors.join(',')).forEach(el => {
    el.disabled = offline;
  });
  _updateAiAttachAvailability();
}

window.addEventListener('online', () => {
  updateAiOnlineState();
  _probeNetwork();
});
window.addEventListener('offline', () => {
  updateAiOnlineState();
  _setNetReachable(false);
});
window.addEventListener('focus', _probeNetwork);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) _probeNetwork();
});
if (navigator.connection && navigator.connection.addEventListener) {
  navigator.connection.addEventListener('change', _probeNetwork);
}
updateAiOnlineState();
_probeNetwork();
_scheduleNetProbe();

// icon — необязательный значок из ZI для служебных сообщений (предупреждение, «думает…»)
function _aiAddMsg(text, role, attachments, icon) {
  const msgs = document.getElementById('aiMsgs');
  const d = document.createElement('div');
  d.className = 'ai-bubble ' + role + (icon ? ' zi-' + icon : '');
  if (attachments && attachments.length) {
    const row = document.createElement('div');
    row.className = 'ai-attachments';
    attachments.forEach(a => row.appendChild(_buildAiAttachmentChip(a, false)));
    d.appendChild(row);
  }
  if (text) {
    const textNode = document.createElement('div');
    textNode.style.whiteSpace = 'pre-wrap';
    if (icon) {
      textNode.innerHTML = ZI[icon];
      _ziText(textNode, text);
    } else {
      textNode.textContent = text;
    }
    d.appendChild(textNode);
  }
  msgs.appendChild(d);
  msgs.scrollTop = msgs.scrollHeight;
  return d;
}

function _aiAddInsertableMsg(text, pos) {
  const t = LANGS[currentLang] || LANGS['en'];
  const msgs = document.getElementById('aiMsgs');
  const wrap = document.createElement('div');
  wrap.className = 'ai-bubble a';
  const textDiv = document.createElement('div');
  textDiv.style.whiteSpace = 'pre-wrap';
  textDiv.textContent = text;
  const btn = document.createElement('button');
  btn.className = 'ai-insert vis';
  btn.style.marginTop = 'var(--s8)';
  btn.innerHTML = _ziLabel('insert', 'aiInsertBtn', t.aiInsertBtn);
  btn.onclick = () => {
    if (_roGuard()) return;
    ed.value = ed.value.slice(0, pos) + text + ed.value.slice(pos);
    ed.selectionStart = ed.selectionEnd = pos + text.length;
    ed.focus();
    render(ed.value);
    btn.disabled = true;
    btn.style.opacity = '.5';
    btn.style.cursor = 'default';
    btn.innerHTML = _ziLabel('check', 'aiEditApplied');
  };
  wrap.appendChild(textDiv);
  wrap.appendChild(btn);
  msgs.appendChild(wrap);
  msgs.scrollTop = msgs.scrollHeight;
  return wrap;
}

function aiPreset(prompt, isEditPreset) {
  if (_aiResponding || _isOffline()) return;
  document.getElementById('aiInput').value = prompt;
  if (isEditPreset && ed.selectionStart === ed.selectionEnd && ed.value) {
    ed.selectionStart = 0;
    ed.selectionEnd = ed.value.length;
  }
  sendAi();
}



// Максимальная длина ответа (в токенах). С запасом: у новых моделей часть уходит на рассуждения
const AI_MAX_OUTPUT_TOKENS = 16000;

// Модели Anthropic, для которых работает серверный fallback при отказе (stop_reason: refusal)
const ANTHROPIC_FALLBACK_MODELS = new Set([
  'claude-fable-5-1',
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-sonnet-5-5'
]);

// Формирует текст ошибки из HTTP-ответа API; при 404 подсказывает обновить список моделей
async function _aiErrorText(res) {
  const err = await res.json().catch(() => ({}));
  const msg = err?.error?.message || `HTTP ${res.status}`;
  if (res.status === 404) {
    const t = LANGS[currentLang] || LANGS['en'];
    return `${msg}
${t.aiModelNotFound}`;
  }
  return msg;
}

// Отправляет запрос к Gemini API и возвращает текст ответа
async function _callGemini(fullPrompt, isEdit, attachments) {
  // Ключ передаётся в заголовке, а не в URL, чтобы не попадать в логи и историю
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(AI_MODEL)}:generateContent`;
  const contents = _aiConvHistory.map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: _aiBuildGeminiParts(m.text, m.attachments)
  }));
  contents.push({ role: 'user', parts: _aiBuildGeminiParts(fullPrompt, attachments) });
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': _aiKey },
    signal: _aiAbortController ? _aiAbortController.signal : undefined,
    body: JSON.stringify({
      system_instruction: { parts: [{ text: _aiSystem(isEdit) }] },
      contents,
      generationConfig: { maxOutputTokens: AI_MAX_OUTPUT_TOKENS }
    })
  });
  if (!res.ok) throw new Error(await _aiErrorText(res));
  const data = await res.json();
  const t = LANGS[currentLang] || LANGS['en'];
  const cand = data.candidates?.[0];
  // Части с thought: true — это рассуждения модели, в ответ их не включаем
  const text = cand?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('') || '';
  if (!text && cand?.finishReason === 'MAX_TOKENS') throw new Error(t.aiTruncatedError);
  if (!text && (data.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY')) {
    throw new Error(t.aiRefusal);
  }
  return text || t.aiEmptyResponse;
}

// Отправляет запрос к Anthropic API и возвращает текст ответа
async function _callAnthropic(fullPrompt, isEdit, attachments) {
  const messages = _aiConvHistory.map(m => ({
    role: m.role === 'user' ? 'user' : 'assistant',
    content: _aiBuildAnthropicContent(m.text, m.attachments)
  }));
  messages.push({ role: 'user', content: _aiBuildAnthropicContent(fullPrompt, attachments) });
  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': _aiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  };
  const body = {
    model: AI_MODEL,
    max_tokens: AI_MAX_OUTPUT_TOKENS,
    system: _aiSystem(isEdit),
    messages
  };
  // При отказе модели сервер сам повторяет запрос на рекомендованной модели
  if (ANTHROPIC_FALLBACK_MODELS.has(AI_MODEL)) {
    headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
    body.fallbacks = 'default';
  }
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers,
    signal: _aiAbortController ? _aiAbortController.signal : undefined,
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(await _aiErrorText(res));
  const data = await res.json();
  const t = LANGS[currentLang] || LANGS['en'];
  if (data.stop_reason === 'refusal') throw new Error(t.aiRefusal);
  // Берём только текстовые блоки (блоки thinking пропускаем)
  const text = (data.content || [])
    .filter(c => c.type === 'text')
    .map(c => c.text)
    .join('');
  if (!text && data.stop_reason === 'max_tokens') throw new Error(t.aiTruncatedError);
  return text || t.aiEmptyResponse;
}

// Основной обработчик отправки сообщения ИИ-ассистенту (чат или правка)
async function sendAi() {
  if (_aiResponding || _isOffline()) return;
  const input = document.getElementById('aiInput');
  const prompt = input.value.trim();
  const attachments = _aiPendingAttachments.slice();
  if (!prompt && !attachments.length) return;

  const t = LANGS[currentLang] || LANGS['en'];

  if (!_aiKey) {
    const backendName = AI_BACKEND === 'gemini' ? 'Google AI Studio' : 'Anthropic';
    _aiAddMsg(t.aiKeyWarning.replace('{backend}', backendName), 'thinking', null, 'warn');
    return;
  }

  const selS = ed.selectionStart,
    selE = ed.selectionEnd;
  const selected = ed.value.substring(selS, selE);
  const isEdit = !!selected;
  const fullPrompt = isEdit
    ? `${prompt}\n\nRewrite the following text according to the instruction above. Return only the rewritten text, ready to directly replace the original — no preamble, no explanation, no quotes around it:\n"""\n${selected}\n"""`
    : prompt;

  input.value = '';
  input.style.height = '34px';
  _clearAiAttachments();
  _aiAddMsg(
    prompt + (selected ? t.aiSelectedSuffix.replace('{n}', selected.length) : ''),
    'u',
    attachments
  );

  setAiResponding(true);
  _aiAbortController = new AbortController();
  const thinking = _aiAddMsg(t.aiThinking, 'thinking', null, 'dots');

  try {
    const text =
      AI_BACKEND === 'gemini'
        ? await _callGemini(fullPrompt, isEdit, attachments)
        : await _callAnthropic(fullPrompt, isEdit, attachments);
    thinking.remove();
    if (isEdit) {
      _aiOfferEdit(selS, selE, selected, text);
    } else {
      _aiAddInsertableMsg(text, selS);
    }
    _aiConvHistory.push({
      role: 'user',
      text: fullPrompt,
      attachments: attachments.length ? attachments : undefined
    });
    _aiConvHistory.push({ role: 'model', text });
    _saveAiConversation();
  } catch (err) {
    thinking.remove();
    if (err.name !== 'AbortError') {
      _aiAddMsg(t.aiErrorPrefix + err.message, 'thinking', null, 'warn');
      if (err instanceof TypeError) _probeNetwork();
    }
  } finally {
    _aiAbortController = null;
    setAiResponding(false);
    document.getElementById('aiInput').focus();
  }
}

// Горизонтальная прокрутка панели инструментов колесом мыши
(function () {
  const tb = document.querySelector('.tb');
  if (!tb) return;

  tb.addEventListener(
    'wheel',
    function (e) {
      // Если панель целиком помещается — ничего не делаем
      if (tb.scrollWidth <= tb.clientWidth) return;

      // Горизонтальный жест тачпада браузер обработает сам
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      // Нормализация единиц: строки -> пиксели
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;

      e.preventDefault();
      tb.scrollLeft += delta;
    },
    { passive: false } // passive:false нужен для preventDefault
  );
})();

// Панель инструментов в тесной шапке: если не помещается даже первая группа кнопок (H1–H4),
// панель скрывается совсем — полоска в несколько пикселей бесполезна. Места станет больше — она вернётся
// (статистика документа — в строке состояния внизу и на ширину шапки не влияет)
(function initToolbarFit() {
  const hd = document.querySelector('.hd');
  const tb = hd && hd.querySelector('.tb');
  if (!tb) return;
  const first = tb.querySelector('.tg');
  // Внутренние отступы .tb (запас под hover) компенсированы отрицательными полями
  const pad = () => {
    const cs = getComputedStyle(tb);
    return (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  };
  const tbWidth = () => tb.getBoundingClientRect().width - pad();
  const update = () => {
    const need = first ? first.getBoundingClientRect().width : 0;
    if (!need) return;
    const off = tbWidth() + 0.5 < need;
    tb.classList.toggle('tb-off', off);
    tb.setAttribute('aria-hidden', off ? 'true' : 'false');
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(tb);
  else window.addEventListener('resize', update);
  update();
})();

// Панель прокручивается по горизонтали: у края, за которым есть ещё кнопки, — мягкое затухание,
// чтобы было видно, что панель можно прокрутить
(function initToolbarEdges() {
  const tb = document.querySelector('.tb');
  if (!tb) return;
  const update = () => {
    const max = tb.scrollWidth - tb.clientWidth;
    tb.classList.toggle('fade-l', tb.scrollLeft > 1);
    tb.classList.toggle('fade-r', max - tb.scrollLeft > 1);
  };
  tb.addEventListener('scroll', update, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(tb);
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
})();

// ---------- Экран загрузки ----------
// Внешние стили (шрифты Google, KaTeX) подключаются асинхронно, а скрипты — с defer, чтобы экран загрузки
// появлялся сразу. Экран скрывается, когда загружены язык, настройки и документы (appReady), стили и шрифты:
// полоса доходит до 100 %, затем экран плавно исчезает.
// Если стили догрузились уже после первой отрисовки, превью, разметка страниц и синхронизация прокрутки
// пересчитываются один раз с настоящими шрифтами.
(function hideBootScreen() {
  const boot = document.getElementById('bootScreen');
  const links = Array.from(document.querySelectorAll('link[data-async-css]'));
  const pendingAtStart = links.some(l => !l.sheet);
  const stylesReady = Promise.all(
    links.map(l =>
      l.sheet
        ? null
        : new Promise(resolve => {
            l.addEventListener('load', resolve, { once: true });
            l.addEventListener('error', resolve, { once: true });
          })
    )
  ).then(() => (document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => {}) : null));
  const timeout = ms => new Promise(resolve => setTimeout(resolve, ms));
  const ready = Promise.all([appReady.catch(() => {}), stylesReady]);
  if (pendingAtStart) {
    ready.then(() => {
      try {
        _invalidateScrollMap();
        render(ed.value);
      } catch (e) {}
    });
  }
  if (!boot) return;
  // Не дольше 15 с: при очень медленной сети приложение показывается, а стили догружаются потом
  Promise.race([ready, timeout(15000)])
    .then(() => (window.ZmdBoot ? Promise.race([ZmdBoot.finish(), timeout(1500)]) : null))
    .then(() => timeout(180))
    .then(() => {
      boot.classList.add('done');
      setTimeout(() => boot.remove(), 400);
    });
})();
