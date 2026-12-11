const id = process.env.ATTEST_EXAMPLE_INVOCATION;
if (id && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
	throw new Error("Invalid full-run invocation ID");
// Keep the registry mirror hostname (including prefix and suffix) under 64 bytes.
export const project = id
	? id.replaceAll("-", "")
	: (process.env.DOKPLOY_PROJECT ?? "e2e");
