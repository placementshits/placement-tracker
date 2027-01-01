const toastTimers = new WeakMap<HTMLElement, number>();

export function showToast(element: HTMLElement, message: string) {
  window.clearTimeout(toastTimers.get(element));
  element.textContent = message;
  toastTimers.set(element, window.setTimeout(() => {
    element.textContent = "";
    toastTimers.delete(element);
  }, 3500));
}
