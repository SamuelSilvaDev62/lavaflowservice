import * as React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from "@react-email/components";

// Email clients do not load the app CSS: keep the existing brand palette inline.
const styles = {
  body: { backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", margin: "0" },
  container: { maxWidth: "560px", padding: "32px 24px" },
  brand: { color: "#2563EB", fontSize: "24px", fontWeight: "700", margin: "0 0 28px" },
  heading: { color: "#0F172A", fontSize: "24px", lineHeight: "1.3", margin: "0 0 20px" },
  text: { color: "#475569", fontSize: "16px", lineHeight: "1.6", margin: "0 0 20px" },
  button: {
    backgroundColor: "#2563EB",
    color: "#ffffff",
    borderRadius: "8px",
    padding: "14px 22px",
    fontSize: "16px",
    textDecoration: "none",
  },
  code: {
    backgroundColor: "#F4F7FA",
    color: "#0F172A",
    padding: "20px",
    fontFamily: "monospace",
    fontSize: "32px",
    fontWeight: "700",
    textAlign: "center" as const,
    borderRadius: "8px",
    overflowWrap: "anywhere" as const,
  },
  footer: { color: "#64748B", fontSize: "13px", lineHeight: "1.6" },
  rule: { borderColor: "#E2E8F0", margin: "28px 0" },
};

interface EmailLayoutProps {
  preview: string;
  title: string;
  children: React.ReactNode;
  action?: { label: string; url: string } | undefined;
  code?: string | undefined;
  security: string;
}

export function EmailLayout({
  preview,
  title,
  children,
  action,
  code,
  security,
}: EmailLayoutProps) {
  return (
    <Html lang="pt-BR" dir="ltr">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Text style={styles.brand}>LavaFlow</Text>
          <Heading style={styles.heading}>{title}</Heading>
          {children}
          {code && <Text style={styles.code}>{code}</Text>}
          {action?.url && (
            <Button href={action.url} style={styles.button}>
              {action.label}
            </Button>
          )}
          <Hr style={styles.rule} />
          <Text style={styles.footer}>{security}</Text>
          <Text style={styles.footer}>LavaFlow · lavaflow.dev</Text>
        </Container>
      </Body>
    </Html>
  );
}

export function EmailText({ children }: { children: React.ReactNode }) {
  return <Text style={styles.text}>{children}</Text>;
}
