import { supportedLanguages } from "@/lib/languageModules";
import useActivityStore from "@/stores/activityStore";
import { formatDistanceToNow } from "date-fns";
import { BookOpenTextIcon, ChevronRightIcon, FileIcon, MessageSquareIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type React from "react";

type RecentActivityEntry = ReturnType<ReturnType<typeof useActivityStore.getState>['getRecentActivities']>[number];

export const RecentActivity = () => {
    const getRecentActivities = useActivityStore(s => s.getRecentActivities);
    const recentActivities = getRecentActivities();
    const navigateTo = useNavigate();

    if (!recentActivities.length) return null;

    return (
        <section>
            <h2 className="text-2xl font-bold text-foreground mb-2 montserrat-font">
                Your Recent Activity
            </h2>

            <p className="text-foreground-light mb-6">
                Pick up where you left off.
            </p>

            <div className="bg-background/50 rounded-xl border px-2 border-foreground/10 divide-y divide-foreground/10">
                {
                    recentActivities.map((activityData) => {
                        const activity = getActivityInfo(activityData);
                        if (!activity) return null;

                        return (
                            <ActivityItem
                                key={activityData.type}
                                icon={activity.icon}
                                title={activity.title}
                                subtitle={activity.subtitle}
                                timestamp={activity.timestamp}
                                onClick={activity.handleClick}
                            />
                        );
                    })
                }
            </div>
        </section>
    );

    function getActivityInfo(activityData: RecentActivityEntry) {
        const timestamp = formatDistanceToNow(activityData.data.timestamp);
        if (activityData.type === 'chat' && 'chatId' in activityData.data) {
            const chatData = activityData.data;
            return {
                icon: MessageSquareIcon,
                title: `Conversation on ${chatData.name}`,
                subtitle: 'AI Chat',
                timestamp,
                handleClick: () => {
                    navigateTo('chat', { state: { chat: chatData.chatId } });
                }
            };
        }

        if (activityData.type === 'document' && 'docId' in activityData.data) {
            const docData = activityData.data;
            return {
                icon: FileIcon,
                title: `${docData.action} ${docData.docName}`,
                subtitle: 'Document Helper',
                timestamp,
                handleClick: () => {
                    navigateTo('documents', { state: { document: docData.docId } });
                }
            };
        }

        if (activityData.type === 'language' && 'languageCode' in activityData.data) {
            const langData = activityData.data;
            return {
                icon: BookOpenTextIcon,
                title: `Module ${langData.module} of your ${supportedLanguages[langData.languageCode]} lesson`,
                subtitle: 'Language Tools',
                timestamp,
                handleClick: () => {
                    navigateTo('language', { state: { language: langData.languageCode } });
                }
            };
        }
        return null;
    }
};

interface ActivityItemProps {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    subtitle: string;
    timestamp: string;
    onClick: () => void;
}

const ActivityItem = ({ icon: Icon, title, subtitle, timestamp, onClick }: ActivityItemProps) => (
    <button
        onClick={onClick}
        className="group cursor-pointer w-full flex items-center justify-between p-4 hover:bg-background/50 transition-colors"
    >
        <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-background/50 flex items-center justify-center">
                {/* Icon color: text-foreground-light */}
                <Icon className="w-5 h-5 text-foreground-light" />
            </div>
            <div className="text-left">
                <h4 className="text-sm font-medium text-foreground montserrat-font">
                    {title}
                </h4>
                <p className="text-xs text-foreground-light">
                    {subtitle} · {timestamp}
                </p>
            </div>
        </div>
        {/* Chevron: text-foreground-light */}
        <ChevronRightIcon className="w-5 h-5 text-foreground-light group-hover:translate-x-1 transition-transform" />
    </button>
);
