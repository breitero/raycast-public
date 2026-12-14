import Foundation
import Vision
import ImageIO

func scan() throws -> [String] {
    let url = URL(fileURLWithPath: CommandLine.arguments[1])
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else {
        throw CocoaError(.fileReadCorruptFile)
    }
    let opts: [CFString: Any] = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: 4096
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else {
        throw CocoaError(.fileReadCorruptFile)
    }
    let request = VNDetectBarcodesRequest()
    request.symbologies = [.qr]
    try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    return (request.results ?? []).compactMap { $0.payloadStringValue }
}
let output = try JSONEncoder().encode(scan())
FileHandle.standardOutput.write(output)
