import type { ContributionAccountData, ContributionRoomData } from "./contributionApi";

function moneyCad(amount: number): string {
	return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(amount);
}

function accountPanelHtml(account: "TFSA" | "FHSA", data: ContributionAccountData): string {
	const lifetimeLine =
		data.lifetimeContributions === undefined
			? ""
			: `<p class="muted contribution-meta">Lifetime contributions: ${moneyCad(data.lifetimeContributions)}</p>`;
	const eventRows =
		data.events.length === 0
			? '<p class="muted">No cash events logged yet.</p>'
			: `<ul class="contribution-events">${data.events
					.map(
						(event, index) =>
							`<li class="contribution-event-row">
								<span><span class="contribution-event-type">${event.type === "contribution" ? "In" : "Out"}</span> ${moneyCad(event.amount)} · ${event.date}</span>
								<button type="button" class="btn btn-text btn-small contribution-event-delete" data-account="${account}" data-event-index="${String(index)}">Remove</button>
							</li>`,
					)
					.join("")}</ul>`;
	return `<article class="contribution-panel" id="contribution-${account.toLowerCase()}-panel">
		<h3>${account}</h3>
		<p class="contribution-remaining">Remaining room: <strong>${moneyCad(data.remainingRoom)}</strong></p>
		${lifetimeLine}
		${eventRows}
		<form class="contribution-starting-form" data-account="${account}">
			<label class="field">
				<span class="field-label">Room before logged events (CAD)</span>
				<input type="number" class="contribution-starting-input" min="0" step="any" value="${data.startingRoom}" data-account="${account}">
			</label>
			<p class="muted contribution-starting-hint">If contributions are already reflected in this number, do not log them again as events.</p>
			<button type="submit" class="btn btn-secondary btn-small">Save room amount</button>
		</form>
		<form class="contribution-event-form" data-account="${account}">
			<div class="contribution-event-fields">
				<label class="field field-inline">
					<span class="field-label">Event</span>
					<select class="contribution-event-type" data-account="${account}">
						<option value="contribution">Contribution</option>
						<option value="withdrawal">Withdrawal</option>
					</select>
				</label>
				<label class="field field-inline">
					<span class="field-label">Date</span>
					<input type="date" class="contribution-event-date" data-account="${account}" required>
				</label>
				<label class="field field-inline">
					<span class="field-label">Amount (CAD)</span>
					<input type="number" class="contribution-event-amount" min="0" step="any" data-account="${account}" required>
				</label>
			</div>
			<button type="submit" class="btn btn-secondary btn-small">Add cash event</button>
		</form>
	</article>`;
}

export function contributionRoomHtml(snapshot: ContributionRoomData): string {
	return accountPanelHtml("TFSA", snapshot.accounts.TFSA) + accountPanelHtml("FHSA", snapshot.accounts.FHSA);
}

export function contributionWarningsHtml(snapshot: ContributionRoomData): string {
	const warnings = [...snapshot.accounts.TFSA.warnings, ...snapshot.accounts.FHSA.warnings];
	if (warnings.length === 0) {
		return "";
	}
	return warnings.map((warning) => `<p class="contribution-warning-line">${warning}</p>`).join("");
}
