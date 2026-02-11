import { AbstractAgent, AgentConfig, RunAgentInput, AgentEvent, Message } from "@ag-ui/client";

export interface LLMProvider {
  streamChat(messages: Message[]): AsyncIterable<AgentEvent>;
}

export interface ManusEvent extends AgentEvent {
  type: "RUN_STARTED" | "TEXT_MESSAGE_START" | "TEXT_MESSAGE_CONTENT" | "TEXT_MESSAGE_END" | "RUN_FINISHED" | "ERROR";
  payload: {
    delta?: string;
    message?: string;
  };
}

export class ManusForgeProvider implements LLMProvider {
  private apiKey: string;
  private baseUrl: string = "https://api.manus.ai/v1";

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async *streamChat(messages: Message[]): AsyncIterable<AgentEvent> {
    try {
      // Structure the request for the Manus Forge API
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: 'manus-forge',
          messages: messages.map(m => ({ role: m.role, content: m.content })),
          stream: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`Manus API error: ${response.statusText}`);
      }

      yield { type: "RUN_STARTED", payload: {} } as ManusEvent;
      yield { type: "TEXT_MESSAGE_START", payload: {} } as ManusEvent;

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Response body is not readable");

      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        // Simplified SSE parsing for demonstration
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') break;
            try {
              const json = JSON.parse(data);
              const delta = json.choices[0].delta?.content;
              if (delta) {
                yield { type: "TEXT_MESSAGE_CONTENT", payload: { delta } } as ManusEvent;
              }
            } catch (e) {
              console.error("Error parsing SSE chunk", e);
            }
          }
        }
      }

      yield { type: "TEXT_MESSAGE_END", payload: {} } as ManusEvent;
      yield { type: "RUN_FINISHED", payload: {} } as ManusEvent;
    } catch (error) {
      yield {
        type: "ERROR",
        payload: { message: error instanceof Error ? error.message : String(error) }
      } as ManusEvent;
    }
  }
}

export class ManusAgent extends AbstractAgent {
  private provider: LLMProvider;

  constructor(config: AgentConfig & { provider: LLMProvider }) {
    super(config);
    this.provider = config.provider;
  }

  protected async *run(input: RunAgentInput): AsyncIterable<AgentEvent> {
    const allMessages = [...(this.messages || []), ...input.messages];

    for await (const event of this.provider.streamChat(allMessages)) {
      yield event;
    }
  }
}
