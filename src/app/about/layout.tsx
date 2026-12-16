import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "JobApply - AI-Powered Job Application Assistant",
  description:
    "Find jobs from all major platforms, generate AI-tailored resumes and cover letters, and track every application. Smart 3-layer filtering matches you with the right opportunities.",
  openGraph: {
    title: "JobApply - AI-Powered Job Application Assistant",
    description:
      "Find jobs, generate tailored resumes, and track applications with AI.",
    url: "https://jobapply.tayon.ai/about",
    siteName: "JobApply",
    images: [
      {
        url: "https://jobapply.tayon.ai/shareimage.jpg",
        width: 1200,
        height: 782,
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "JobApply - AI-Powered Job Application Assistant",
    description:
      "Find jobs, generate tailored resumes, and track applications with AI.",
    images: ["https://jobapply.tayon.ai/shareimage.jpg"],
  },
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
