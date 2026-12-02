//! Exposes the resolved tract version to the program (reported in every result row).
use std::fs;

fn main() {
    let lock = fs::read_to_string("Cargo.lock").unwrap_or_default();
    let version = lock
        .split("[[package]]")
        .find(|block| block.contains("name = \"tract-onnx\""))
        .and_then(|block| block.lines().find(|l| l.starts_with("version = ")))
        .map(|l| l.trim_start_matches("version = ").trim_matches('"').to_string())
        .unwrap_or_else(|| "unknown".to_string());
    println!("cargo:rustc-env=TRACT_VERSION={}", version);
    println!("cargo:rerun-if-changed=Cargo.lock");
}
