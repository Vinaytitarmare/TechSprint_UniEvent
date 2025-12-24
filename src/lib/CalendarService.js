import { Prompt, ResponseType, useAuthRequest, makeRedirectUri } from 'expo-auth-session';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';

// --- CONFIGURATION ---
// This is the ORIGINAL Client ID that was working before refactoring
const CLIENT_ID = Constants.expoConfig?.extra?.googleWebClientId || process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

const DISCOVERY = {
    authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
};

const SCOPES = [
    'openid',
    'https://www.googleapis.com/auth/calendar.events',
];

WebBrowser.maybeCompleteAuthSession();

export const useCalendarAuth = () => {
    const redirectUri = makeRedirectUri({ useProxy: true });

    console.log("Using Redirect URI (Calendar):", redirectUri);

    const [request, response, promptAsync] = useAuthRequest(
        {
            clientId: CLIENT_ID,
            scopes: SCOPES,
            redirectUri: redirectUri,
            responseType: ResponseType.Token,
            prompt: Prompt.SelectAccount,
            usePKCE: false, // Fix for "code_challenge_method" error
        },
        DISCOVERY
    );
    return { request, response, promptAsync };
};

export const createMeetEvent = async (accessToken, eventDetails) => {
    try {
        const { title, description, startAt, endAt } = eventDetails;

        const eventBody = {
            summary: title,
            description: description,
            start: { dateTime: startAt }, // ISO String
            end: { dateTime: endAt },
            conferenceData: {
                createRequest: {
                    requestId: `req-${Date.now()}`,
                    conferenceSolutionKey: { type: 'hangoutsMeet' },
                },
            },
        };

        const response = await fetch(
            'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(eventBody),
            }
        );

        const data = await response.json();

        if (data.error) throw new Error(data.error.message);

        return {
            meetLink: data.hangoutLink,
            eventId: data.id,
            htmlLink: data.htmlLink // Link to calendar event
        };

    } catch (error) {
        console.error("Calendar API Error:", error);
        throw error;
    }
};

export const addToCalendar = async (accessToken, event) => {
    try {
        const eventBody = {
            summary: event.title,
            description: `${event.description}\n\nApp Event ID: ${event.id}`,
            location: event.location,
            start: { dateTime: event.startAt },
            end: { dateTime: event.endAt },
        };

        const response = await fetch(
            'https://www.googleapis.com/calendar/v3/calendars/primary/events',
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(eventBody),
            }
        );

        const data = await response.json();
        if (data.error) throw new Error(data.error.message);
        return data;
    } catch (error) {
        console.error("Add to Calendar Error:", error);
        throw error;
    }
};
