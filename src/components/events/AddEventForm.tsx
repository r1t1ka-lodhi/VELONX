"use client";

import { useState } from "react";
import { useFormSubmit } from "@/lib/hooks/useFormSubmit";
import { ApiClientError, eventsApi } from "@/lib/api/client";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Calendar } from "lucide-react";

interface AddEventFormProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onEventAdded?: () => void;
}

export default function AddEventForm({
    open,
    onOpenChange,
    onEventAdded,
}: AddEventFormProps) {
    const [formData, setFormData] = useState({
        title: "",
        description: "",
        date: "",
        time: "",
        timezone: "UTC",
        meetingLink: "",
        platform: "google-meet",
        type: "workshop",
        maxAttendees: "",
    });

    const { submit: handleSubmit, submitting: loading } = useFormSubmit(async () => {
        try {
            const event = await eventsApi.create({
                title: formData.title.trim(),
                description: formData.description.trim(),
                type: formData.type.toUpperCase() as "WORKSHOP" | "HACKATHON" | "WEBINAR",
                date: new Date(`${formData.date}T${formData.time}`).toISOString(),
                meetingLink: formData.meetingLink.trim(),
                maxSeats: formData.maxAttendees ? Number(formData.maxAttendees) : null,
            });
            if (!event.success) throw new Error("Failed to create event");
        } catch (error) {
            const validationMessage = error instanceof ApiClientError
                ? error.details?.errors?.[0]?.message
                : undefined;
            toast.error(validationMessage || (error instanceof Error ? error.message : "Failed to create event"));
            return;
        }

        // Reset form
        setFormData({
            title: "",
            description: "",
            date: "",
            time: "",
            timezone: "UTC",
            meetingLink: "",
            platform: "google-meet",
            type: "workshop",
            maxAttendees: "",
        });

        onOpenChange(false);
        onEventAdded?.();
    });

    const handleChange = (field: string, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-150 w-[calc(100%-2rem)] mx-auto bg-[#0a0a0f] border-white/10 max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-2xl font-bold text-white flex items-center gap-2">
                        <Calendar className="w-6 h-6 text-cyan-400" />
                        Schedule New Event
                    </DialogTitle>
                    <DialogDescription className="text-gray-400">
                        Schedule a new event with a meeting link for attendees.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6 py-4">
                    {/* Title */}
                    <div className="space-y-2">
                        <Label htmlFor="title" className="text-white">
                            Event Title <span className="text-red-400" aria-label="required">*</span>
                        </Label>
                        <Input
                            id="title"
                            value={formData.title}
                            onChange={(e) => handleChange("title", e.target.value)}
                            placeholder="e.g., Web Development Workshop"
                            className="bg-white/5 border-white/10 text-white"
                            required
                            aria-required="true"
                            aria-describedby="title-hint"
                        />
                        <p id="title-hint" className="sr-only">Enter a descriptive title for your event</p>
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                        <Label htmlFor="description" className="text-white">
                            Description <span className="text-red-400" aria-label="required">*</span>
                        </Label>
                        <Textarea
                            id="description"
                            value={formData.description}
                            onChange={(e) => handleChange("description", e.target.value)}
                            placeholder="Brief description of the event..."
                            className="bg-white/5 border-white/10 text-white resize-none"
                            rows={3}
                            required
                            aria-required="true"
                            aria-describedby="description-hint"
                        />
                        <p id="description-hint" className="sr-only">Provide a brief description of what attendees can expect from this event</p>
                    </div>

                    {/* Date and Time Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="date" className="text-white">
                                Date <span className="text-red-400" aria-label="required">*</span>
                            </Label>
                            <Input
                                id="date"
                                type="date"
                                value={formData.date}
                                onChange={(e) => handleChange("date", e.target.value)}
                                className="bg-white/5 border-white/10 text-white"
                                required
                                aria-required="true"
                                aria-describedby="date-hint"
                            />
                            <p id="date-hint" className="sr-only">Select the date when the event will take place</p>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="time" className="text-white">
                                Time <span className="text-red-400" aria-label="required">*</span>
                            </Label>
                            <Input
                                id="time"
                                type="time"
                                value={formData.time}
                                onChange={(e) => handleChange("time", e.target.value)}
                                className="bg-white/5 border-white/10 text-white"
                                required
                                aria-required="true"
                                aria-describedby="time-hint"
                            />
                            <p id="time-hint" className="sr-only">Choose the start time in your local time zone</p>
                        </div>
                    </div>

                    {/* Platform and Type Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="platform" className="text-white">
                                Meeting Platform <span className="text-red-400" aria-label="required">*</span>
                            </Label>
                            <Select
                                value={formData.platform}
                                onValueChange={(value) => handleChange("platform", value)}
                            >
                                <SelectTrigger 
                                    id="platform"
                                    className="bg-white/5 border-white/10 text-white"
                                    aria-label="Select meeting platform"
                                    aria-describedby="platform-hint"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-[#0a0a0f] border-white/10">
                                    <SelectItem value="google-meet">Google Meet</SelectItem>
                                    <SelectItem value="zoom">Zoom</SelectItem>
                                    <SelectItem value="teams">Microsoft Teams</SelectItem>
                                    <SelectItem value="discord">Discord</SelectItem>
                                </SelectContent>
                            </Select>
                            <p id="platform-hint" className="sr-only">Choose the platform where the event will be hosted</p>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="type" className="text-white">
                                Event Type <span className="text-red-400" aria-label="required">*</span>
                            </Label>
                            <Select
                                value={formData.type}
                                onValueChange={(value) => handleChange("type", value)}
                            >
                                <SelectTrigger 
                                    id="type"
                                    className="bg-white/5 border-white/10 text-white"
                                    aria-label="Select event type"
                                    aria-describedby="type-hint"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-[#0a0a0f] border-white/10">
                                    <SelectItem value="workshop">Workshop</SelectItem>
                                    <SelectItem value="hackathon">Hackathon</SelectItem>
                                    <SelectItem value="webinar">Webinar</SelectItem>
                                </SelectContent>
                            </Select>
                            <p id="type-hint" className="sr-only">Select the type of event you are creating</p>
                        </div>
                    </div>

                    {/* Meeting Link */}
                    <div className="space-y-2">
                        <Label htmlFor="meetingLink" className="text-white">
                            Meeting Link <span className="text-red-400" aria-label="required">*</span>
                        </Label>
                        <Input
                            id="meetingLink"
                            type="url"
                            value={formData.meetingLink}
                            onChange={(e) => handleChange("meetingLink", e.target.value)}
                            placeholder="https://meet.google.com/abc-defg-hij"
                            className="bg-white/5 border-white/10 text-white"
                            required
                            aria-required="true"
                            aria-describedby="meetingLink-hint"
                        />
                        <p id="meetingLink-hint" className="sr-only">Enter the full URL for the meeting link where attendees will join</p>
                    </div>

                    {/* Max Attendees */}
                    <div className="space-y-2">
                        <Label htmlFor="maxAttendees" className="text-white">
                            Maximum Attendees <span className="text-red-400" aria-label="required">*</span>
                        </Label>
                        <Input
                            id="maxAttendees"
                            type="number"
                            min="1"
                            value={formData.maxAttendees}
                            onChange={(e) => handleChange("maxAttendees", e.target.value)}
                            placeholder="e.g., 50"
                            className="bg-white/5 border-white/10 text-white"
                            required
                            aria-required="true"
                            aria-describedby="maxAttendees-hint"
                        />
                        <p id="maxAttendees-hint" className="sr-only">Enter the maximum number of people who can register for this event</p>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="border-white/20 text-gray-300 hover:bg-white/5"
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            className="glow-button text-black font-semibold"
                            disabled={loading}
                        >
                            {loading ? "Creating..." : "Create Event"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
