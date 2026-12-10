import type { VerbContext } from "@sageox/attest";

import {
	account,
	fill,
	goto,
	openApp,
	press,
	type Slot,
	slot,
	typePassword,
	waitForPath,
} from "./ui.js";

// The fixture Givens. `use` names the slot a scenario runs on; instance-pool.ts
// reads these calls from the compiled plans to lease the right instances, so
// every fixture Given starts with one.

const SIGN_IN_FORM = 'form:has(input[name="password"])';

export const verbs = {
	async use(ctx: VerbContext, body: { slot: Slot }) {
		const { url } = await slot(ctx, body.slot);
		return { slot: body.slot, reachable: url.length > 0 };
	},

	async visit(ctx: VerbContext, body: { slot: Slot }) {
		const { url } = await slot(ctx, body.slot);
		await goto(ctx, `${url}/`, `Open the ${body.slot} Dokploy`);
		return { opened: true };
	},

	/** Signs in through Dokploy's own sign-in page, as the owner (Jordan) or the member (Casey). */
	async signIn(ctx: VerbContext, body: { as: "owner" | "member" }) {
		const { url } = await slot(ctx, "ready");
		const { email } = await account(ctx, body.as);
		const opened = await openApp(
			ctx,
			`${url}/`,
			`${SIGN_IN_FORM} button[type="submit"]`,
			"Open the sign-in page",
		);
		await fill(
			ctx,
			`${SIGN_IN_FORM} input[name="email"]`,
			email,
			"Type the email address",
		);
		await press(
			ctx,
			`${SIGN_IN_FORM} input[name="password"]`,
			"Click the password field",
		);
		await typePassword(ctx, body.as);
		await press(ctx, `${SIGN_IN_FORM} button[type="submit"]`, "Press Login");
		const signedIn = await waitForPath(
			ctx,
			url,
			"/dashboard/",
			"Wait for the dashboard",
			30_000,
		);
		return { signedIn, reloaded: opened.reloaded };
	},
};

export const verbsMeta = {
	use: { title: "Pick the Dokploy instance" },
	visit: { title: "Open Dokploy" },
	signIn: { title: "Sign in" },
};
