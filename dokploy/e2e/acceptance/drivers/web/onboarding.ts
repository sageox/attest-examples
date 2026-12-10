import { randomBytes } from "node:crypto";

import type { VerbContext } from "@sageox/attest";

import {
	fill,
	goto,
	openApp,
	pageText,
	press,
	slot,
	waitFor,
	waitForPath,
} from "./ui.js";

// First run. While no owner exists, `/` sends a visitor to `/register`
// ("Setup the server"). Registering creates the owner and lands on the
// getting-started guide at /dashboard/home. Once an owner exists, /register
// redirects to sign-in and no sign-up form is offered (pages/register.tsx,
// pages/index.tsx getServerSideProps).

const REGISTER_FORM = 'form:has(input[name="confirmPassword"])';

export const verbs = {
	async firstVisit(ctx: VerbContext) {
		const { url } = await slot(ctx, "fresh");
		await goto(ctx, `${url}/`, "Open Dokploy for the first time");
		await waitFor(
			ctx,
			{ selector: REGISTER_FORM },
			"Wait for the setup form",
			30_000,
		);
		const page = await pageText(ctx, "Read the first screen");
		return {
			path: page.path,
			offersSetup:
				page.path === "/register" && page.text.includes("Setup the server"),
		};
	},

	async register(ctx: VerbContext, body: { name: string; lastName: string }) {
		const { url } = await slot(ctx, "onboarding");
		const email = `${body.name.toLowerCase()}-${randomBytes(3).toString("hex")}@example.test`;
		const password = randomBytes(18).toString("base64url");
		// Registered before it is typed, so every output from here on masks it.
		ctx.exportPrivate("ownerPassword", password);
		const opened = await openApp(
			ctx,
			`${url}/register`,
			`${REGISTER_FORM} button[type="submit"]`,
			"Open the setup page",
		);
		await fill(
			ctx,
			`${REGISTER_FORM} input[name="name"]`,
			body.name,
			"Type the first name",
		);
		await fill(
			ctx,
			`${REGISTER_FORM} input[name="lastName"]`,
			body.lastName,
			"Type the last name",
		);
		await fill(
			ctx,
			`${REGISTER_FORM} input[name="email"]`,
			email,
			"Type the email address",
		);
		await fill(
			ctx,
			`${REGISTER_FORM} input[name="password"]`,
			password,
			"Type a password",
		);
		await fill(
			ctx,
			`${REGISTER_FORM} input[name="confirmPassword"]`,
			password,
			"Confirm the password",
		);
		await press(
			ctx,
			`${REGISTER_FORM} button[type="submit"]`,
			"Press Register",
		);
		const landed = await waitForPath(
			ctx,
			url,
			"/dashboard/home",
			"Wait for the dashboard",
			45_000,
		);
		return { registered: landed, reloaded: opened.reloaded };
	},

	async welcomed(ctx: VerbContext) {
		await waitFor(
			ctx,
			{ textContains: "get your first app" },
			"Wait for the getting-started guide",
			20_000,
		);
		const page = await pageText(ctx, "Read the getting-started guide");
		return {
			onDashboard: page.path === "/dashboard/home",
			guideShown:
				page.text.includes("Let's get your first app") &&
				page.text.includes("Ship something"),
		};
	},

	async revisitRegister(ctx: VerbContext) {
		const { url } = await slot(ctx, "onboarding");
		await goto(ctx, `${url}/register`, "Open the setup page again");
		await waitFor(
			ctx,
			{ selector: 'form input[name="email"]' },
			"Wait for the page to settle",
			20_000,
		);
		const page = await pageText(ctx, "Read where the setup page went");
		return {
			path: page.path,
			setupOffered: page.text.includes("Setup the server"),
			signInShown: page.text.includes("Sign in"),
		};
	},
};

export const verbsMeta = {
	firstVisit: { title: "Open a Dokploy nobody has set up" },
	register: { title: "Create the first admin" },
	welcomed: { title: "Read the getting-started guide" },
	revisitRegister: { title: "Open the setup page after setup" },
};
