class Quxbrief < Formula
  desc "BazQux unread headline briefings for Chromium and Vivaldi"
  homepage "https://github.com/MANICX100/QuxBrief"
  url "https://github.com/MANICX100/QuxBrief/releases/download/v0.2.0/QuxBrief-chromium.zip"
  sha256 "b03c5abd5ba273836a608c177d7e1babf78d052e0027b0624892bd2279930c03"
  version "0.2.0"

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
