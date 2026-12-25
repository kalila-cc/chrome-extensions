// ==UserScript==
// @name         SaveTwitter 体验优化
// @namespace    local.savetwitter.clean-download
// @version      1.1.3
// @description  粘贴推文自动解析，按视频精选 1500p 以内的清晰度，所有视频均触发下载后立即返回。保留原始下载地址并移除下载广告弹层。
// @match        https://savetwitter.net/*
// @match        https://www.savetwitter.net/*
// @run-at       document-start
// @grant        GM_addStyle
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  const LIMIT = 1500;
  const results = '#data-result, #search-result';
  const selector = 'a.tw-button-dl';
  const adHandler = /^\s*showAd\s*\(\s*\)\s*;?\s*$/;
  const moreSelector = '#cnext, a.more-video, .more-video a, button.more-video';
  const clicked = new WeakSet();
  let returnTimer;
  let pasteTimer;

  GM_addStyle([
    '#dlModal, .st-skip, .tw-right p:has(> .st-skip:only-child) { display: none !important; }',
    '.tw-video a.st-high { background: #737980 !important; border-color: #737980 !important; color: white !important; }'
  ].join('\n'));

  function isPost(text) {
    if (!/^https?:\/\/\S+$/i.test(text)) return false;
    try {
      const url = new URL(text);
      return !url.username && !url.password && !url.port &&
        /^(?:(?:www|mobile|m)\.)?(?:twitter|x)\.com$/i.test(url.hostname) &&
        /^\/(?:[\w]{1,15}|i\/web)\/status(?:es)?\/[1-9]\d{0,19}(?:\/(?:video|photo)\/\d+)?\/?$/i.test(url.pathname);
    } catch {
      return false;
    }
  }

  // 原生粘贴会触发 input，站内剪贴板按钮则异步写入 value，不触发 input。
  // 只在用户粘贴后短暂等待，不读取剪贴板，也不在打字时提交。
  function afterPaste(input, previous) {
    clearTimeout(pasteTimer);
    const deadline = Date.now() + 15000;
    function check() {
      if (!input.isConnected || Date.now() > deadline) return;
      const form = input.closest('#search-form');
      if (!form || form.matches('.hidden, [hidden]')) return;
      const button = form.querySelector('button.btn-red');
      if (input.value === previous || !button || button.disabled ||
          document.readyState === 'loading') {
        pasteTimer = setTimeout(check, 100);
        return;
      }
      if (isPost(input.value.trim())) button.click();
    }
    pasteTimer = setTimeout(check, 60);
  }

  document.addEventListener('paste', event => {
    if (event.target.matches?.('#search-form #s_input')) afterPaste(event.target);
  }, true);
  document.addEventListener('input', event => {
    if (!event.target.matches?.('#search-form #s_input')) return;
    clearTimeout(pasteTimer);
    if (event.inputType === 'insertFromPaste') afterPaste(event.target);
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.id === 's_input') clearTimeout(pasteTimer);
  }, true);

  function isReadyDownload(link) {
    if (link.matches('.action-convert, .action-progress')) return false;
    try {
      const url = new URL(link.getAttribute('href') || '', location.href);
      return url.protocol === 'https:' &&
        url.hostname === 'dl.snapcdn.app' && url.pathname === '/get' &&
        url.searchParams.has('token');
    } catch {
      return false;
    }
  }

  function cleanLink(link) {
    if (adHandler.test(link.getAttribute('onclick') || '')) link.removeAttribute('onclick');
    if (isReadyDownload(link) && link.target !== '_self') link.target = '_self';
  }

  function isVideo(link) {
    return /MP4/i.test(link.textContent) && !link.matches('.action-convert, .action-progress');
  }

  function filterCard(card) {
    const links = [...card.querySelectorAll(selector + ', .tw-right a, .tw-right button')];
    // 只精简含 MP4 的卡片，独立图片仍可下载。
    const hasVideo = links.some(isVideo);
    const choices = links.map(link => {
      const match = isVideo(link) && link.textContent.match(/(\d{2,5})\s*p\b/i);
      return { link, height: match ? Number(match[1]) : 0 };
    });
    let best = 0;
    let keep;
    for (const { link, height } of choices) {
      if (height > best && height <= LIMIT) {
        best = height;
        keep = link;
      }
    }
    for (const { link, height } of choices) {
      const extra = hasVideo && !isVideo(link) && (
        link.matches('.tw-button-dl, .action-convert, .action-progress, [id^="convert_mp3_"]') ||
        /photo|image|mp3|照片|图片/i.test(link.textContent)
      );
      link.classList.toggle('st-skip', extra || (height > 0 && height <= LIMIT && link !== keep));
      link.classList.toggle('st-high', height > LIMIT);
    }
  }

  // 以视频卡片为单位计数。切换清晰度不重复计数，换一批卡片自动重新开始。
  function allClicked(root) {
    const cards = [...root.querySelectorAll('.tw-video')].filter(card =>
      [...card.querySelectorAll(selector)].some(isVideo));
    return cards.length > 0 && cards.every(card => clicked.has(card));
  }

  function returnToForm(more) {
    const form = document.getElementById('search-form');
    const input = form?.querySelector('#s_input');
    if (!input) return more.click();
    // 触发原按钮，但避免它的首页导航取消还没收到响应的附件请求。
    more.addEventListener('click', event => event.preventDefault(), { once: true });
    more.click();
    document.querySelectorAll(results).forEach(root => root.replaceChildren());
    document.querySelectorAll('.section-rm').forEach(el => el.style.removeProperty('display'));
    form.classList.remove('hidden');
    input.value = '';
    const icon = form.querySelector('#paste .img-trash');
    icon?.classList.replace('img-trash', 'img-paste');
    input.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function recordDownload(link) {
    const card = link.closest('.tw-video');
    const root = card?.closest(results);
    if (!root || !isVideo(link)) return;
    clicked.add(card);
    clearTimeout(returnTimer);
    if (!allClicked(root)) return;
    // 当前点击的浏览器默认动作执行完就返回，不等待下载响应。
    returnTimer = setTimeout(() => {
      if (!card.isConnected || !root.contains(card) || !allClicked(root)) return;
      const more = root.querySelector(moreSelector) ||
        [...root.querySelectorAll('a, button')].find(el => /^Download more videos$/i.test(el.textContent.trim()));
      if (more) returnToForm(more);
    }, 0);
  }

  function handleClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('#search-form #paste')) {
      clearTimeout(pasteTimer);
      const input = document.getElementById('s_input');
      if (input && !target.closest('#paste').querySelector('.img-trash')) afterPaste(input, input.value);
      return;
    }
    if (target.closest('#search-form button, ' + moreSelector)) {
      clearTimeout(pasteTimer);
      clearTimeout(returnTimer);
      return;
    }
    const link = target.closest(selector);
    if (!link || (event.button !== 0 && event.button !== 1)) return;
    cleanLink(link);
    const modal = document.getElementById('dlModal');
    if (modal) {
      modal.style.setProperty('display', 'none', 'important');
      document.body?.classList.remove('modal-open');
    }
    if (event.defaultPrevented || !isReadyDownload(link)) return;
    recordDownload(link);
    // 保留浏览器原生下载和组合键行为，只拦截普通点击的额外广告处理器。
    if (!event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.stopImmediatePropagation();
    }
  }
  window.addEventListener('click', handleClick, true);
  window.addEventListener('auxclick', handleClick, true);

  function cleanTree(root, cards) {
    if (root.matches?.(selector)) cleanLink(root);
    root.querySelectorAll?.(selector).forEach(cleanLink);
    if (root.matches?.('.tw-video')) cards.add(root);
    root.querySelectorAll?.('.tw-video').forEach(card => cards.add(card));
  }

  const observer = new MutationObserver(records => {
    const cards = new Set();
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target.matches(selector)) cleanLink(record.target);
        continue;
      }
      record.addedNodes.forEach(node => cleanTree(node, cards));
      const element = record.type === 'characterData' ? record.target.parentElement : record.target;
      const card = element?.closest?.('.tw-video');
      if (card) cards.add(card);
    }
    cards.forEach(filterCard);
  });
  observer.observe(document, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ['onclick', 'href', 'target']
  });
  const initial = new Set();
  cleanTree(document, initial);
  initial.forEach(filterCard);
})();
