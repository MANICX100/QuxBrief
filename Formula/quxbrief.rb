class Quxbrief < Formula
  desc "BazQux unread headline briefings for Chromium and Vivaldi"
  homepage "https://github.com/MANICX100/QuxBrief"
  url "https://github.com/MANICX100/QuxBrief/releases/download/v0.1.2/QuxBrief-chromium.zip"
  sha256 "91bee2e008fef588e2fcaacd244d6fa1c35bed3de5edc170835aba9c2e34443c"
  version "0.1.2"

  def install
    (share/"quxbrief").install "manifest.json", "reader.js", "headlines.js", "background.js", "reader.css"
  end

  def caveats
    "Use Load unpacked in your browser for #{opt_share}/quxbrief."
  end

  test do
    assert_path_exists share/"quxbrief/manifest.json"
  end
end
