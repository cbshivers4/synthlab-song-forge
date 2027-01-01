import React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";

interface Props {
  name?: string;
  reply?: string;
  originalMessage?: string;
  requestType?: string;
  projectName?: string;
}

const kindOf = (requestType?: string) => (requestType === "recording" ? "recording" : "collaboration");

const Email = ({ name, reply, originalMessage, requestType, projectName }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Reply to your {kindOf(requestType)} request</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>SYNCLAB</Text>
        <Heading style={heading}>Reply to your {kindOf(requestType)} request</Heading>
        <Text style={paragraph}>Hi {name && name.trim() ? name.trim() : "there"},</Text>
        <Text style={paragraph}>{reply && reply.trim() ? reply : "…"}</Text>
        {projectName && projectName.trim() ? (
          <Text style={muted}>Project or song: {projectName.trim()}</Text>
        ) : null}
        <Hr style={hr} />
        <Text style={muted}>Your original message</Text>
        <Section style={quote}>
          <Text style={quoteText}>{originalMessage && originalMessage.trim() ? originalMessage : ""}</Text>
        </Section>
        <Text style={muted}>SYNCLAB — create. record. produce. finish. · https://synclabsapp.com</Text>
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: (data: Record<string, unknown>) =>
    `Re: your ${kindOf(typeof data["requestType"] === "string" ? data["requestType"] : undefined)} request — SYNCLAB`,
  displayName: "Reply to a musician request",
  previewData: {
    name: "Jane",
    reply: "Thanks for reaching out — I'd love to hear what you have in mind. Send me a rough mix and let's set up a session.",
    originalMessage: "Looking to collaborate on a synth track.",
    requestType: "collaboration",
    projectName: "Night Drive",
  },
} satisfies TemplateEntry;

const main = { backgroundColor: "#ffffff", fontFamily: "Arial, Helvetica, sans-serif" };
const container = { padding: "28px 24px", maxWidth: "560px" };
const brand = { fontSize: "13px", fontWeight: "700", letterSpacing: "2px", color: "#0f766e", margin: "0 0 12px" };
const heading = { fontSize: "21px", fontWeight: "700", color: "#111315", margin: "0 0 18px" };
const paragraph = { fontSize: "15px", lineHeight: "24px", color: "#1c1f22", margin: "0 0 16px", whiteSpace: "pre-wrap" as const };
const muted = { fontSize: "12px", lineHeight: "18px", color: "#5b6167", margin: "0 0 10px" };
const hr = { border: "none", borderTop: "1px solid #e3e6e8", margin: "22px 0" };
const quote = { backgroundColor: "#f4f6f7", borderRadius: "6px", padding: "14px 16px", margin: "0 0 18px" };
const quoteText = { fontSize: "13px", lineHeight: "20px", color: "#3c4247", margin: "0", whiteSpace: "pre-wrap" as const };
