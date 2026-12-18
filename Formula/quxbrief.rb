class Quxbrief < Formula
  desc "BazQux unread headline briefings for Chromium and Vivaldi"
  homepage "https://github.com/MANICX100/QuxBrief"
  url "https://github.com/MANICX100/QuxBrief/releases/download/v0.1.1/QuxBrief-chromium.zip"
  sha256 "407de2da465e0a9b9c82766e60d28bf50f4b5bf5266a7e45ac859701339f2a8d"
  version "0.1.1"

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
