class Quxbrief < Formula
  desc "BazQux unread headline briefings for Chromium and Vivaldi"
  homepage "https://github.com/MANICX100/QuxBrief"
  url "https://github.com/MANICX100/QuxBrief/releases/download/v0.1.0/QuxBrief-chromium.zip"
  sha256 "d3437526ef901428c773c54a0a5f09922594ab873de16a2267da447447802b2b"
  version "0.1.0"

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
