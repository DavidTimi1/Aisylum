import { SendIcon } from "lucide-react";
import type { Message } from "@/hooks/use-chat";
import { MarkdownText } from "@/components/ui/markdown-text";

interface MessageListProps {
    messages: Message[];
    noPlaceholder?: boolean;
}

export const MessageList = ({ messages, noPlaceholder }: MessageListProps) => {
    return (
        messages.length === 0 && !noPlaceholder ? (
            <div className="flex items-center justify-center h-full">
                <div className="text-center space-y-3 max-w-md">
                    <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                        <SendIcon className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground montserrat-font">Private Assistance</h3>
                    <p className="text-sm text-muted-foreground">
                        Ask questions in your language. All conversations stay on your device.
                    </p>
                </div>
            </div>

        ) : (
            messages.map((msg, idx) => (
                <div
                    key={idx}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                    <div
                        className={`max-w-[80%] rounded-md px-4 py-3 ${msg.role === "user"
                                ? "bg-accent text-accent-foreground"
                                : "bg-card border border-border text-card-foreground"
                            }`}
                    >
                        {msg.role === "assistant" ? (
                            <MarkdownText content={msg.content} />
                        ) : (
                            <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                        )}
                    </div>
                </div>
            ))
        )
    );
};
