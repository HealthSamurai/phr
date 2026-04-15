import {
	Button,
	Card,
	CardContent,
	Input,
} from "@health-samurai/react-components";
import { Bot, Loader2, Send, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getCsrfToken } from "../../lib/auth";

let msgCounter = 0;

interface ChatMessage {
	id: string;
	role: "user" | "assistant";
	content: string;
}

export function CopilotSection({ patientId }: { patientId: string }) {
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [input, setInput] = useState("");
	const [streaming, setStreaming] = useState(false);
	const bottomRef = useRef<HTMLDivElement>(null);
	const abortRef = useRef<AbortController | null>(null);

	const messageCount = messages.length;
	// biome-ignore lint/correctness/useExhaustiveDependencies: scroll on message count change
	useEffect(() => {
		bottomRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [messageCount, streaming]);

	async function handleSend() {
		const text = input.trim();
		if (!text || streaming) return;

		const userMsg: ChatMessage = {
			id: `msg-${++msgCounter}`,
			role: "user",
			content: text,
		};
		const newMessages = [...messages, userMsg];
		setMessages(newMessages);
		setInput("");
		setStreaming(true);

		// Add placeholder for assistant
		const assistantMsg: ChatMessage = {
			id: `msg-${++msgCounter}`,
			role: "assistant",
			content: "",
		};
		setMessages([...newMessages, assistantMsg]);

		try {
			const csrfToken = getCsrfToken();
			const controller = new AbortController();
			abortRef.current = controller;

			const res = await fetch(`/api/patients/${patientId}/copilot/chat`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
				},
				body: JSON.stringify({
					messages: newMessages.map((m) => ({
						role: m.role,
						content: m.content,
					})),
				}),
				signal: controller.signal,
			});

			if (!res.ok || !res.body) {
				throw new Error(`Error ${res.status}`);
			}

			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let buffer = "";
			let fullContent = "";

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;

				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split("\n\n");
				buffer = lines.pop() ?? "";

				for (const chunk of lines) {
					const eventMatch = chunk.match(/^event: (.+)/);
					const dataMatch = chunk.match(/data: (.+)/);
					if (!eventMatch || !dataMatch) continue;

					const event = eventMatch[1];
					const data = dataMatch[1];

					if (event === "message") {
						try {
							const parsed = JSON.parse(data ?? "{}") as {
								content?: string;
							};
							if (parsed.content) {
								fullContent += parsed.content;
								setMessages((prev) => {
									const updated = [...prev];
									const last = updated[updated.length - 1];
									if (last?.role === "assistant") {
										last.content = fullContent;
									}
									return [...updated];
								});
							}
						} catch {
							// skip
						}
					}
				}
			}
		} catch (err) {
			if ((err as Error).name !== "AbortError") {
				setMessages((prev) => {
					const updated = [...prev];
					const last = updated[updated.length - 1];
					if (last?.role === "assistant" && !last.content) {
						last.content = "Sorry, there was an error processing your request.";
					}
					return [...updated];
				});
			}
		} finally {
			setStreaming(false);
			abortRef.current = null;
		}
	}

	return (
		<div className="flex flex-col" style={{ height: "calc(100vh - 16rem)" }}>
			{/* Messages */}
			<Card className="flex-1 overflow-hidden !py-0">
				<CardContent className="flex h-full flex-col overflow-y-auto p-4">
					{messages.length === 0 ? (
						<div className="flex flex-1 flex-col items-center justify-center gap-2 text-text-tertiary">
							<Bot className="size-10" />
							<p>Ask me anything about this patient's health records.</p>
							<p className="text-sm">
								I have access to their conditions, medications, and allergies.
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{messages.map((msg) => (
								<div
									key={msg.id}
									className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
								>
									<div className="flex items-start gap-2 max-w-[80%]">
										{msg.role === "assistant" && (
											<Bot className="mt-1 size-5 shrink-0 text-text-brand-primary" />
										)}
										<div
											className={`rounded-lg px-3 py-2 ${
												msg.role === "user"
													? "bg-bg-link text-text-primary_on-brand"
													: "bg-bg-secondary text-text-primary"
											}`}
										>
											{msg.role === "assistant" && !msg.content && streaming ? (
												<Loader2 className="size-4 animate-spin" />
											) : (
												<p className="whitespace-pre-wrap text-sm">
													{msg.content}
												</p>
											)}
										</div>
										{msg.role === "user" && (
											<User className="mt-1 size-5 shrink-0 text-text-secondary" />
										)}
									</div>
								</div>
							))}
							<div ref={bottomRef} />
						</div>
					)}
				</CardContent>
			</Card>

			{/* Input */}
			<div className="mt-3 flex gap-2">
				<Input
					value={input}
					onChange={(e) => setInput(e.target.value)}
					placeholder="Ask about this patient..."
					disabled={streaming}
					onKeyDown={(e) => {
						if (e.key === "Enter" && !e.shiftKey) {
							e.preventDefault();
							handleSend();
						}
					}}
				/>
				<Button onClick={handleSend} disabled={streaming || !input.trim()}>
					{streaming ? (
						<Loader2 className="size-4 animate-spin" />
					) : (
						<Send className="size-4" />
					)}
				</Button>
			</div>
		</div>
	);
}
