// plural-speech <file.wav> <locale>: macOS on-device speech to text for the desktop app's mic.
// Prints one JSON line: {"text": "..."} or {"error": "permission" | "language" | "failed", "message": "..."}.
// Built by scripts/build-electron.mjs with an embedded Info.plist that carries the usage text.
import Foundation
import Speech

func emit(_ object: [String: String]) {
    if let data = try? JSONSerialization.data(withJSONObject: object) {
        FileHandle.standardOutput.write(data)
        FileHandle.standardOutput.write(Data("\n".utf8))
    }
}

let args = CommandLine.arguments
guard args.count >= 3 else {
    emit(["error": "failed", "message": "usage: plural-speech <file.wav> <locale>"])
    exit(2)
}
let url = URL(fileURLWithPath: args[1])
let locale = Locale(identifier: args[2])

SFSpeechRecognizer.requestAuthorization { status in
    guard status == .authorized else {
        emit(["error": "permission"])
        exit(3)
    }
    guard let recognizer = SFSpeechRecognizer(locale: locale), recognizer.isAvailable else {
        emit(["error": "language"])
        exit(4)
    }
    let request = SFSpeechURLRecognitionRequest(url: url)
    request.shouldReportPartialResults = false
    if recognizer.supportsOnDeviceRecognition {
        request.requiresOnDeviceRecognition = true
    }
    recognizer.recognitionTask(with: request) { result, error in
        if let error = error {
            emit(["error": "failed", "message": error.localizedDescription])
            exit(5)
        }
        if let result = result, result.isFinal {
            emit(["text": result.bestTranscription.formattedString])
            exit(0)
        }
    }
}

RunLoop.main.run(until: Date().addingTimeInterval(80))
emit(["error": "failed", "message": "timed out"])
exit(6)
