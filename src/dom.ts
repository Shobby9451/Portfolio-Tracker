export function requireElement(document: Document, id: string): HTMLElement {
	const element = document.getElementById(id);
	if (element === null) {
		throw new Error("missing element #" + id);
	}
	return element;
}
