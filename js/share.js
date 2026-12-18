// Renders the day as a 1080×1350 image. Only totals are drawn, never task titles.
const W = 1080;
const H = 1350;

function svgImage(svg) {
  const copy = svg.cloneNode(true);
  copy.querySelectorAll("title").forEach((t) => t.remove());
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", 1280);
  copy.setAttribute("height", 760);
  copy.setAttribute("color", "#f4f7fc");
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  return img.decode().then(() => img);
}

export async function dayImage({ svg, title, date, work, life }) {
  const font = (weight, size) => `${weight} ${size}px "Readex Pro", sans-serif`;
  await Promise.all([document.fonts.load(font(500, 40), "ميزان"), document.fonts.load(font(400, 40), "ميزان")]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const c = canvas.getContext("2d");
  const text = (value, x, y, size, color, weight = 400) => {
    c.font = font(weight, size);
    c.fillStyle = color;
    c.fillText(value, x, y);
  };
  c.direction = "rtl";
  c.textAlign = "center";
  c.fillStyle = "#0b0d14";
  c.fillRect(0, 0, W, H);

  text(date, W / 2, 150, 34, "#a3a9b8");
  text(title, W / 2, 246, 76, "#f4f7fc", 500);
  c.drawImage(await svgImage(svg), 40, 350, 1000, 594);

  text(String(work), 770, 1090, 92, "#8fd0ff", 500);
  text("الشغل", 770, 1146, 34, "#a3a9b8");
  text(String(life), 310, 1090, 92, "#7cecbc", 500);
  text("الحياة", 310, 1146, 34, "#a3a9b8");
  text("ميزان", W / 2, 1270, 36, "#f4f7fc", 500);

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
