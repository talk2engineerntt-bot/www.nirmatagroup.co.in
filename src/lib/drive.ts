import { createServerFn } from "@tanstack/react-start";
import { ConnectorType, GoogleDriveTools, type CallToolResult } from "@/lib/app-data/types";
import { classifyCallToolError } from "@/lib/app-data/errors";

const FOLDER = "Nirmata Group";

export type DriveItem = { id: string; name: string; link: string | null };

export type DriveView = {
  state: "pending" | "login" | "ready" | "not_connected" | "unavailable" | "error";
  message: string;
  detail?: string;
  loginUrl?: string;
  folderId: string | null;
  files: DriveItem[];
};

async function drive(tool: string, args: Record<string, unknown>) {
  const { callTool } = await import("@/lib/app-data/client.server");
  return callTool(tool, args, { connectorType: ConnectorType.GoogleDrive });
}

type DriveRow = DriveItem & { mime: string };

function itemsFrom(data: unknown): DriveRow[] {
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const list = Array.isArray(data)
    ? data
    : Array.isArray(record.files)
      ? record.files
      : Array.isArray(record.items)
        ? record.items
        : Array.isArray(record.results)
          ? record.results
          : [];
  return list.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const id = String(row.file_id ?? row.fileId ?? row.id ?? "");
    const name = String(row.name ?? row.title ?? "");
    if (!id || !name) return [];
    const linkValue = row.web_view_link ?? row.webViewLink;
    const link = typeof linkValue === "string" ? linkValue : null;
    const mime = String(row.mime_type ?? row.mimeType ?? "");
    return [{ id, name, link, mime }];
  });
}

function viewFrom(result: CallToolResult, files: DriveItem[] = [], folderId: string | null = null): DriveView {
  if (result.ok) {
    return { state: "ready", message: "Google Drive is connected.", folderId, files };
  }
  const classified = classifyCallToolError(result);
  const base = { folderId: null, files: [] as DriveItem[], detail: classified?.detail, loginUrl: result.loginUrl };
  if (result.pending || classified?.kind === "pending") {
    return { ...base, state: "pending", message: "Connecting to Google Drive…" };
  }
  if (result.loginRequired || classified?.kind === "login") {
    return { ...base, state: "login", message: "Continue with Grok to use Google Drive." };
  }
  if (classified?.kind === "not_connected") {
    return { ...base, state: "not_connected", message: "Connect Google Drive and Gmail in Grok, then open this site again." };
  }
  if (classified?.kind === "scope_denied") {
    return { ...base, state: "unavailable", message: "Google Drive is not available for this app." };
  }
  if (classified?.kind === "access_denied") {
    return { ...base, state: "error", message: "You don't have access to this Google Drive." };
  }
  return { ...base, state: "error", message: classified?.message ?? "Google Drive could not be reached." };
}

async function findFolder() {
  const found = await drive(GoogleDriveTools.search, { query: FOLDER, max_results: 20 });
  if (!found.ok) return { found, folder: null as DriveItem | null };
  const folder =
    itemsFrom(found.data).find((item) => item.name === FOLDER && (item as DriveItem & { mime?: string }).mime?.includes("folder")) ??
    itemsFrom(found.data).find((item) => item.name === FOLDER) ??
    null;
  return { found, folder };
}

async function loadDriveView(): Promise<DriveView> {
  const { found, folder } = await findFolder();
  if (!found.ok) return viewFrom(found);
  if (!folder) return { state: "ready", message: "Google Drive is connected. The Nirmata Group folder will be created when you save.", folderId: null, files: [] };
  const listed = await drive(GoogleDriveTools.listFolder, { folder_id: folder.id });
  if (!listed.ok) return viewFrom(listed);
  return { state: "ready", message: "Google Drive is connected.", folderId: folder.id, files: itemsFrom(listed.data) };
}

async function ensureFolderView(): Promise<DriveView> {
  const { found, folder } = await findFolder();
  if (!found.ok) return viewFrom(found);
  if (!folder) {
    const created = await drive(GoogleDriveTools.createFolder, { name: FOLDER });
    if (!created.ok) return viewFrom(created);
  }
  return loadDriveView();
}

export const loadDrive = createServerFn({ method: "POST" }).handler(async () => loadDriveView());

export const ensureDriveFolder = createServerFn({ method: "POST" }).handler(async () => ensureFolderView());

function cleanUpload(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Invalid file");
  const { name, data, mime } = input as { name?: unknown; data?: unknown; mime?: unknown };
  if (typeof name !== "string" || name.trim().length < 1 || name.length > 180) throw new Error("Invalid name");
  if (typeof data !== "string" || data.length < 1 || data.length > 6_000_000) throw new Error("File is too large");
  const type = typeof mime === "string" && mime.length < 120 ? mime : "application/octet-stream";
  return { name: name.trim(), data, mime: type };
}

export const saveToDrive = createServerFn({ method: "POST" })
  .validator(cleanUpload)
  .handler(async ({ data }) => {
    const folderView = await ensureFolderView();
    if (folderView.state !== "ready") return folderView;
    return {
      ...folderView,
      message: folderView.folderId
        ? `Google Drive is connected. ${data.name} stays in Saved files — Drive can open the Nirmata Group folder, but it cannot receive an uploaded file from here.`
        : folderView.message,
    };
  });
