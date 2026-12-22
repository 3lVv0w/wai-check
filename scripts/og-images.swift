// Draws the 1200×630 social preview images (og:image) for WAI CHECK and every province.
// macOS only (CoreGraphics + CoreText). Run with:  npm run og
import Foundation
import CoreGraphics
import CoreText
import ImageIO
import UniformTypeIdentifiers

struct Province: Decodable { let id, name, region, item, mascot, color: String }

let W: CGFloat = 1200, H: CGFloat = 630
let outDir = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "public/og")
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

func rgb(_ hex: String, _ alpha: CGFloat = 1) -> CGColor {
  var v: UInt64 = 0
  Scanner(string: hex.replacingOccurrences(of: "#", with: "")).scanHexInt64(&v)
  return CGColor(srgbRed: CGFloat((v >> 16) & 0xff) / 255, green: CGFloat((v >> 8) & 0xff) / 255, blue: CGFloat(v & 0xff) / 255, alpha: alpha)
}

let boldFont = "SukhumvitSet-Bold", textFont = "SukhumvitSet-Medium"

func line(_ text: String, font: String, size: CGFloat, color: CGColor) -> CTLine {
  let f = CTFontCreateWithName(font as CFString, size, nil)
  let attrs: [NSAttributedString.Key: Any] = [NSAttributedString.Key(kCTFontAttributeName as String): f,
                                              NSAttributedString.Key(kCTForegroundColorAttributeName as String): color]
  return CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attrs))
}

func fitted(_ text: String, font: String, maxSize: CGFloat, maxWidth: CGFloat, color: CGColor) -> CTLine {
  var size = maxSize
  while size > 24 {
    let l = line(text, font: font, size: size, color: color)
    if CGFloat(CTLineGetTypographicBounds(l, nil, nil, nil)) <= maxWidth { return l }
    size -= 4
  }
  return line(text, font: font, size: size, color: color)
}

func draw(_ l: CTLine, in ctx: CGContext, x: CGFloat, baseline yFromTop: CGFloat) {
  ctx.textPosition = CGPoint(x: x, y: H - yFromTop)
  CTLineDraw(l, ctx)
}

func render(title: String, subtitle: String, tagline: String, emoji: String, accent: String, file: String) throws {
  let ctx = CGContext(data: nil, width: Int(W), height: Int(H), bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!

  // Earth/seismic background
  ctx.setFillColor(rgb("#0b0907")); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
  let glow = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: [rgb("#422a08"), rgb("#221606"), rgb("#0b0907")] as CFArray, locations: [0, 0.55, 1])!
  let centre = CGPoint(x: 930, y: H / 2)
  ctx.drawRadialGradient(glow, startCenter: centre, startRadius: 0, endCenter: centre, endRadius: 560, options: [.drawsAfterEndLocation])

  // Rings behind the emoji
  ctx.setStrokeColor(rgb("#eab308", 0.75)); ctx.setLineWidth(6); ctx.setLineDash(phase: 0, lengths: [60, 26])
  ctx.strokeEllipse(in: CGRect(x: centre.x - 200, y: centre.y - 200, width: 400, height: 400))
  ctx.setStrokeColor(rgb("#f59e0b", 0.4)); ctx.setLineWidth(3); ctx.setLineDash(phase: 0, lengths: [24, 14, 8, 14])
  ctx.strokeEllipse(in: CGRect(x: centre.x - 245, y: centre.y - 245, width: 490, height: 490))
  ctx.setLineDash(phase: 0, lengths: [])

  // Province / site emoji, centred in the rings
  let e = line(emoji, font: "AppleColorEmoji", size: 230, color: rgb("#ffffff"))
  var asc: CGFloat = 0, desc: CGFloat = 0
  let ew = CGFloat(CTLineGetTypographicBounds(e, &asc, &desc, nil))
  ctx.textPosition = CGPoint(x: centre.x - ew / 2, y: centre.y - (asc - desc) / 2)
  CTLineDraw(e, ctx)

  // Brand
  ctx.setFillColor(rgb("#eab308")); ctx.fillEllipse(in: CGRect(x: 72, y: H - 104, width: 22, height: 22))
  draw(line("WAI CHECK", font: boldFont, size: 34, color: rgb("#fcf9f2")), in: ctx, x: 108, baseline: 104)

  // Copy
  let textWidth: CGFloat = 640
  draw(fitted(title, font: boldFont, maxSize: 118, maxWidth: textWidth, color: rgb("#fcf9f2")), in: ctx, x: 72, baseline: 290)
  draw(fitted(subtitle, font: boldFont, maxSize: 76, maxWidth: textWidth, color: rgb(accent)), in: ctx, x: 72, baseline: 390)
  draw(fitted(tagline, font: textFont, maxSize: 32, maxWidth: textWidth, color: rgb("#f3e4be", 0.85)), in: ctx, x: 72, baseline: 470)

  // Bottom strip
  let strip = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: [rgb("#f59e0b"), rgb("#eab308"), rgb("#ef4444")] as CFArray, locations: [0, 0.5, 1])!
  ctx.saveGState(); ctx.clip(to: CGRect(x: 0, y: 0, width: W, height: 12))
  ctx.drawLinearGradient(strip, start: .zero, end: CGPoint(x: W, y: 0), options: [])
  ctx.restoreGState()

  let url = outDir.appendingPathComponent(file)
  let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, ctx.makeImage()!, [kCGImageDestinationLossyCompressionQuality: 0.86] as CFDictionary)
  guard CGImageDestinationFinalize(dest) else { throw NSError(domain: "og", code: 1) }
}

let provinces = try JSONDecoder().decode([Province].self, from: FileHandle.standardInput.readDataToEndOfFile())

try render(title: "วันนี้แผ่นดินนิ่งไหม?", subtitle: "เช็กแผ่นดินไหวและดินถล่ม",
           tagline: "USGS เรียลไทม์ • ความชื้นดิน 77 จังหวัด • การ์ด IG Story",
           emoji: "🪨", accent: "#eab308", file: "default.jpg")
for p in provinces {
  try render(title: p.name, subtitle: "แผ่นดินไหวไหมวันนี้?",
             tagline: "แรงสั่นสะเทือน USGS • ความชื้นดิน • กับ\(p.mascot)",
             emoji: p.item, accent: "#eab308", file: "\(p.id).jpg")
}
print("Wrote \(provinces.count + 1) images to \(outDir.path)")
