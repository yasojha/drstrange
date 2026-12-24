const holdMilliseconds = 475;
const movementLimit = 10;
const trigger = '[data-quick-title]';

export function setupCalendarPreview(calendar, preview) {
 const title = preview.querySelector('strong');
 const meta = preview.querySelector('.calendar-preview-meta');
 const detail = preview.querySelector('.calendar-preview-detail');
 let pending = null;
 let anchor = null;
 let suppressClick = null;

 function cancelHold() {
  if (pending) clearTimeout(pending.timer);
  pending = null;
 }

 function dismiss() {
  cancelHold();
  anchor?.removeAttribute('aria-describedby');
  anchor = null;
  preview.hidden = true;
 }

 function show(button) {
  dismiss();
  anchor = button;
  title.textContent = button.dataset.quickTitle;
  meta.textContent = button.dataset.quickMeta;
  detail.textContent = button.dataset.quickDetail;
  button.setAttribute('aria-describedby', preview.id);
  preview.style.visibility = 'hidden';
  preview.hidden = false;
  requestAnimationFrame(() => {
   if (anchor !== button) return;
   const box = button.getBoundingClientRect();
   const viewportWidth = document.documentElement.clientWidth;
   const viewportHeight = document.documentElement.clientHeight;
   const {width, height} = preview.getBoundingClientRect();
   const gap = 10;
   const left = Math.max(gap, Math.min(box.left + (box.width - width) / 2, viewportWidth - width - gap));
   const above = box.top - height - gap;
   const top = above >= gap ? above : Math.max(gap, Math.min(box.bottom + gap, viewportHeight - height - gap));
   preview.style.left = `${left}px`;
   preview.style.top = `${top}px`;
   preview.style.visibility = '';
  });
 }

 // Cancel the hold on a swipe and leave the calendar's native scrolling active.
 calendar.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  const button = event.target.closest(trigger);
  if (!button) return;
  dismiss();
  const {pointerId, clientX, clientY} = event;
  const timer = setTimeout(() => {
   suppressClick = button;
   show(button);
  }, holdMilliseconds);
  pending = {button, pointerId, clientX, clientY, timer};
 });
 document.addEventListener('pointerdown', event => {
  if (calendar.contains(event.target) && event.target.closest(trigger)) {
   if (event.isPrimary && event.button === 0) suppressClick = null;
  } else dismiss();
 }, true);
 document.addEventListener('pointermove', event => {
  if (pending?.pointerId !== event.pointerId) return;
  if (Math.hypot(event.clientX - pending.clientX, event.clientY - pending.clientY) > movementLimit) cancelHold();
 }, {passive:true});
 for (const type of ['pointerup','pointercancel']) {
  document.addEventListener(type, event => {
   if (pending?.pointerId === event.pointerId) cancelHold();
  });
 }
 calendar.addEventListener('contextmenu', event => {
  const button = event.target.closest(trigger);
  if (!button || (event.pointerType === 'mouse' && !pending && suppressClick !== button)) return;
  event.preventDefault();
  if (pending?.button === button) {
   suppressClick = button;
   show(button);
  }
 });
 calendar.addEventListener('click', event => {
  const button = event.target.closest(trigger);
  if (!button) return;
  if (button === suppressClick && (event.detail !== 0 || event.pointerType)) {
   event.preventDefault();
   event.stopImmediatePropagation();
   suppressClick = null;
  } else dismiss();
 }, true);
 calendar.addEventListener('focusin', event => {
  const button = event.target.closest(trigger);
  if (button?.matches(':focus-visible') && !pending) show(button);
 });
 calendar.addEventListener('focusout', event => {
  if (event.target === anchor && anchor !== suppressClick) dismiss();
 });
 document.addEventListener('keydown', event => {
  if (event.key === 'Escape') dismiss();
 });
 window.addEventListener('scroll', dismiss, {capture:true, passive:true});
 window.addEventListener('resize', dismiss);
 return dismiss;
}
