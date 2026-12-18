// Renders a day as a 1080×1350 picture. Only totals are drawn, never task titles or notes.
import { INSCRIPTION, sealInk, sealSvg } from "./seal.js";

const W = 1080;
const H = 1350;
const TEXT = "#f2f4f9";
const QUIET = "#b4bccb";

function picture(svg, width, height) {
  const copy = typeof svg === "string" ? new DOMParser().parseFromString(svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'), "image/svg+xml").documentElement : svg.cloneNode(true);
  copy.querySelectorAll("title").forEach((t) => t.remove());
  const set = (name, value) => copy.setAttribute(name, value);
  set("xmlns", "http://www.w3.org/2000/svg");
  set("width", width);
  set("height", height);
  set("color", TEXT);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  return img.decode().then(() => img);
}

/**
 * @param day a day record  @param text what is struck on the seal  @param scale SVG element, drawn when the day is not sealed
 */
export async function dayImage({ day, text, scale, title, date }) {
  const font = (weight, size, family = "Readex Pro") => `${weight} ${size}px "${family}", sans-serif`;
  await Promise.all([font(400, 40), font(500, 40), font(600, 40, "Reem Kufi")].map((f) => document.fonts.load(f, "ميزان 19")));
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const c = canvas.getContext("2d");
  const write = (value, x, y, f, color) => {
    c.font = f;
    c.fillStyle = color;
    c.fillText(value, x, y);
  };
  c.direction = "rtl";
  c.textAlign = "center";
  c.fillStyle = "#11151e";
  c.fillRect(0, 0, W, H);

  write(date, W / 2, 140, font(400, 34), QUIET);
  write(title, W / 2, 250, font(600, 88, "Reem Kufi"), TEXT);

  if (day.seal) {
    const size = 620;
    const cy = 650;
    c.drawImage(await picture(sealSvg(day), size * 2, size * 2), (W - size) / 2, cy - size / 2, size, size);
    const unit = size / 200;
    for (const line of INSCRIPTION) write(text[line.part], W / 2, cy + line.y * unit, font(line.weight, line.size * unit, line.font), sealInk(day.grade));
  } else {
    c.drawImage(await picture(scale, 1740, 1164), 105, 360, 870, 582);
  }

  for (const [value, label, x, color] of [[day.work, "الشغل", 730, "#7cc4ff"], [day.life, "الحياة", 350, "#5fe3ab"]]) {
    write(String(value), x, 1100, font(500, 88), TEXT);
    write(label, x, 1158, font(400, 34), QUIET);
    c.fillStyle = color;
    c.beginPath();
    c.arc(x + c.measureText(label).width / 2 + 26, 1147, 9, 0, 7);
    c.fill();
  }
  write("ميزان", W / 2, 1272, font(600, 40, "Reem Kufi"), TEXT);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("canvas"))), "image/png"));
}

export function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Phones get the share sheet, everything else gets a file. */
export async function shareOrDownload(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (e) {
      if (e.name === "AbortError") return "cancelled";
    }
  }
  download(blob, name);
  return "downloaded";
}
