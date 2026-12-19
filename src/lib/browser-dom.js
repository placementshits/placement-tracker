export const get = (id) => document.getElementById(id);

export function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

export function addOptions(select, choices) {
  for (const choice of choices) select.add(new Option(choice, choice));
}
export function formValues(formElement, names) {
  const data = new FormData(formElement);
  return Object.fromEntries(names.map((name) => [name, String(data.get(name) ?? "").trim()]));
}
