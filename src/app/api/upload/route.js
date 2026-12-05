
import { NextResponse } from "next/server";
import config from "@/lib/config";
import { getToken } from "next-auth/jwt";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET
    });

    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const data = await req.formData();
    const file = data.get("file");
    const apiKey = config.ai.apiKey;

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    if (!apiKey || apiKey.includes("your_") ||
        !apiKey.trim()) {
      return NextResponse.json(
        { error: "MuAPI API key is missing" },
        { status: 500 }
      );
    }

    const fd = new FormData();
    fd.append("file", file);

    const uploadRes = await fetch(
      config.ai.uploadEndpoint ||
      "https://api.muapi.ai/api/v1/upload_file",
      {
        method: "POST",
        headers: {
          "x-api-key": apiKey
        },
        body: fd
      }
    );

    if (!uploadRes.ok) {
      console.error(
        "[UPLOAD_FAILED]",
        uploadRes.status
      );

      return NextResponse.json(
        {
          error: "MuAPI upload failed",
          providerStatus: uploadRes.status
        },
        { status: 502 }
      );
    }

    const result = await uploadRes.json();

    const candidates = [
      result.url,
      result.file_url,
      result.fileUrl,
      result.mediaUrl,
      result.media_url,
      result.data?.url,
      result.data?.file_url,
      result.data?.fileUrl,
      result.data?.mediaUrl,
      result.data?.media_url,
      result.data?.[0]?.url,
      result.data?.[0]?.file_url,
      result.output?.url,
      result.output?.[0]?.url
    ];

    const mediaUrl = candidates.find(
      value =>
        typeof value === "string" &&
        value.startsWith("https://")
    );

    if (!mediaUrl) {
      console.error(
        "[MEDIA_URL_MISSING]",
        Object.keys(result)
      );

      return NextResponse.json(
        {
          error: "Upload completed but no valid media URL was returned"
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      url: mediaUrl,
      mediaUrl: mediaUrl,
      file_url: mediaUrl
    });

  } catch (error) {
    console.error("[UPLOAD_ERROR]", error.message);

    return NextResponse.json(
      { error: "Media upload failed" },
      { status: 500 }
    );
  }
}
