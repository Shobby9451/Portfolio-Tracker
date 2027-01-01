import {
	addCashEventAction,
	type ContributionHost,
	removeCashEventAction,
	saveStartingRoomAction,
} from "./portfolioContributionClient";

function onContributionFormSubmit(host: ContributionHost, form: HTMLFormElement): void {
	if (form.classList.contains("contribution-starting-form")) {
		const account = form.dataset.account;
		if (account !== "TFSA" && account !== "FHSA") {
			return;
		}
		const input = form.querySelector(".contribution-starting-input") as HTMLInputElement | null;
		if (input === null) {
			return;
		}
		void saveStartingRoomAction(host, account, Number(input.value));
		return;
	}
	if (form.classList.contains("contribution-event-form")) {
		const account = form.dataset.account;
		if (account !== "TFSA" && account !== "FHSA") {
			return;
		}
		const typeSelect = form.querySelector(".contribution-event-type") as HTMLSelectElement | null;
		const dateInput = form.querySelector(".contribution-event-date") as HTMLInputElement | null;
		const amountInput = form.querySelector(".contribution-event-amount") as HTMLInputElement | null;
		if (typeSelect === null || dateInput === null || amountInput === null) {
			return;
		}
		const type = typeSelect.value === "withdrawal" ? "withdrawal" : "contribution";
		void addCashEventAction(host, account, type, dateInput.value, Number(amountInput.value));
		form.reset();
	}
}

function onContributionGridClick(host: ContributionHost, event: Event): void {
	const button = (event.target as HTMLElement | null)?.closest(".contribution-event-delete");
	if (button === null || button === undefined) {
		return;
	}
	const account = button.getAttribute("data-account");
	const indexRaw = button.getAttribute("data-event-index");
	if (account !== "TFSA" && account !== "FHSA") {
		return;
	}
	if (indexRaw === null) {
		return;
	}
	void removeCashEventAction(host, account, Number(indexRaw));
}

export function bindContributionEvents(host: ContributionHost): void {
	const grid = host.contribution.contributionGrid;
	grid.addEventListener("submit", (event) => {
		const form = event.target as HTMLFormElement;
		if (
			form.classList.contains("contribution-starting-form") === false &&
			form.classList.contains("contribution-event-form") === false
		) {
			return;
		}
		event.preventDefault();
		onContributionFormSubmit(host, form);
	});
	grid.addEventListener("click", (event) => {
		onContributionGridClick(host, event);
	});
}
