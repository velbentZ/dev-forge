import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const buildDir = resolve(process.cwd(), 'build');
const iconsetDir = resolve(buildDir, 'DevForge.iconset');
const icnsPath = resolve(buildDir, 'icon.icns');
const tray1xPath = resolve(buildDir, 'trayTemplate.png');
const tray2xPath = resolve(buildDir, 'trayTemplate@2x.png');

mkdirSync(buildDir, { recursive: true });

if (process.platform !== 'darwin') {
  console.log('Skipping macOS .icns icon generation on non-darwin host.');
  process.exit(0);
}

if (existsSync(icnsPath) && existsSync(tray1xPath) && existsSync(tray2xPath) && !process.argv.includes('--force')) {
  console.log('macOS icons already exist in build/ (pass --force to regenerate).');
  process.exit(0);
}

rmSync(iconsetDir, { recursive: true, force: true });
mkdirSync(iconsetDir, { recursive: true });

const swiftSource = `
import AppKit
import Foundation

func savePNG(_ image: NSImage, to path: String, pixelSize: Int) {
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: pixelSize,
        pixelsHigh: pixelSize,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!
    rep.size = NSSize(width: pixelSize, height: pixelSize)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    image.draw(in: NSRect(x: 0, y: 0, width: pixelSize, height: pixelSize))
    NSGraphicsContext.restoreGraphicsState()
    let data = rep.representation(using: .png, properties: [:])!
    try! data.write(to: URL(fileURLWithPath: path))
}

func makeAppIcon(size: Int) -> NSImage {
    let s = CGFloat(size)
    let img = NSImage(size: NSSize(width: s, height: s))
    img.lockFocus()

    let inset = s * 0.08
    let rect = NSRect(x: inset, y: inset, width: s - inset * 2, height: s - inset * 2)
    let radius = rect.width * 0.22
    let path = NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius)

    let gradient = NSGradient(
        starting: NSColor(calibratedRed: 0.976, green: 0.451, blue: 0.086, alpha: 1.0),
        ending: NSColor(calibratedRed: 0.855, green: 0.298, blue: 0.039, alpha: 1.0)
    )!
    gradient.draw(in: path, angle: -90)

    let font = NSFont.systemFont(ofSize: rect.width * 0.43, weight: .bold)
    let attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: NSColor.white
    ]
    let text = NSAttributedString(string: "DF", attributes: attrs)
    let textSize = text.size()
    let textRect = NSRect(
        x: (s - textSize.width) / 2.0,
        y: (s - textSize.height) / 2.0 - s * 0.01,
        width: textSize.width,
        height: textSize.height
    )
    text.draw(in: textRect)
    img.unlockFocus()
    return img
}

func makeTrayIcon(size: Int) -> NSImage {
    let s = CGFloat(size)
    let img = NSImage(size: NSSize(width: s, height: s))
    img.lockFocus()

    let pad = s * 0.09
    let rect = NSRect(x: pad, y: pad, width: s - pad * 2, height: s - pad * 2)
    let radius = rect.width * 0.24
    let border = NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius)
    border.lineWidth = max(1.4, s * 0.08)
    NSColor.black.setStroke()
    border.stroke()

    let font = NSFont.systemFont(ofSize: rect.width * 0.52, weight: .heavy)
    let attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: NSColor.black
    ]
    let text = NSAttributedString(string: "DF", attributes: attrs)
    let textSize = text.size()
    let textRect = NSRect(
        x: (s - textSize.width) / 2.0,
        y: (s - textSize.height) / 2.0 - s * 0.01,
        width: textSize.width,
        height: textSize.height
    )
    text.draw(in: textRect)
    img.unlockFocus()
    return img
}

let args = CommandLine.arguments
let iconsetDir = args[1]
let tray1x = args[2]
let tray2x = args[3]

let sizes: [(String, Int)] = [
    ("icon_16x16.png", 16),
    ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32),
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024),
]

for (name, px) in sizes {
    let img = makeAppIcon(size: px)
    savePNG(img, to: iconsetDir + "/" + name, pixelSize: px)
}

savePNG(makeTrayIcon(size: 18), to: tray1x, pixelSize: 18)
savePNG(makeTrayIcon(size: 36), to: tray2x, pixelSize: 36)
`;

execFileSync('swift', ['-', iconsetDir, tray1xPath, tray2xPath], {
  input: swiftSource,
  stdio: ['pipe', 'inherit', 'inherit'],
});

execFileSync('iconutil', ['-c', 'icns', iconsetDir, '-o', icnsPath], {
  stdio: 'inherit',
});

rmSync(iconsetDir, { recursive: true, force: true });
console.log(`Generated macOS icons -> ${icnsPath}, ${tray1xPath}, ${tray2xPath}`);
