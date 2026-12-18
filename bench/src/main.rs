use std::collections::HashSet;
use std::io;

// Lower bound for a one-shot native messaging host. Both paths get
// decoded, NFC-normalized titles with collapsed whitespace.
fn main() {
    let mut titles: Vec<String> =
        serde_json::from_str(&io::read_to_string(io::stdin()).unwrap()).unwrap();
    let mut seen = HashSet::with_capacity(titles.len());
    titles.retain(|title| seen.insert(title.to_lowercase()));
    serde_json::to_writer(io::stdout().lock(), &titles).unwrap();
}
