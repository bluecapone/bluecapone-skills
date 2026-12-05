// A stand-in model for a scratch omp session. It speaks the OpenAI chat-completions stream.
// A user message holds `CALL <json>`: the model calls that tool once, then repeats the tool result as `RESULT <text>`.
// Prints its port. Runs as its own process, because the tests wait on omp with spawnSync.
import { createServer } from "node:http";

const text = (message) => (typeof message.content === "string" ? message.content : (message.content ?? []).map((part) => part.text ?? "").join(""));

const server = createServer((request, response) => {
	let body = "";
	request.on("data", (chunk) => (body += chunk));
	request.on("end", () => {
		if (!request.url.endsWith("/chat/completions")) {
			response.writeHead(200, { "content-type": "application/json" });
			return response.end(JSON.stringify({ object: "list", data: [] }));
		}
		const { messages } = JSON.parse(body);
		const last = messages.at(-1);
		const call = text(messages.findLast((message) => message.role === "user")).match(/CALL (.*)$/m);
		let delta = { content: "none" };
		if (last.role === "tool") delta = { content: `RESULT ${text(last)}` };
		else if (call) {
			const { tool, args } = JSON.parse(call[1]);
			delta = { tool_calls: [{ index: 0, id: "call_1", type: "function", function: { name: tool, arguments: JSON.stringify(args) } }] };
		}
		const chunk = (delta, finish_reason) =>
			`data: ${JSON.stringify({ id: "mock", object: "chat.completion.chunk", created: 0, model: "mock", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
		response.writeHead(200, { "content-type": "text/event-stream" });
		response.write(chunk({ role: "assistant", ...delta }, null));
		response.write(chunk({}, delta.tool_calls ? "tool_calls" : "stop"));
		response.end("data: [DONE]\n\n");
	});
});
server.listen(0, "127.0.0.1", () => console.log(server.address().port));
