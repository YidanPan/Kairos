use super::{error, Result};
use ring::{
    aead, pbkdf2,
    rand::{SecureRandom, SystemRandom},
};
use std::{io::Write, num::NonZeroU32, path::Path};
use tempfile::NamedTempFile;

const MAGIC: &[u8] = b"KAIROS01";
const FAILED: &str = "Wrong password or damaged encrypted backup.";
const LIMIT: u64 = 256 * 1024 * 1024;

fn key(password: &str, salt: &[u8]) -> Result<aead::LessSafeKey> {
    let mut bytes = [0; 32];
    pbkdf2::derive(
        pbkdf2::PBKDF2_HMAC_SHA256,
        NonZeroU32::new(600_000).unwrap(),
        salt,
        password.as_bytes(),
        &mut bytes,
    );
    let key = aead::UnboundKey::new(&aead::AES_256_GCM, &bytes).map_err(error)?;
    bytes.fill(0);
    Ok(aead::LessSafeKey::new(key))
}

fn seal(mut bytes: Vec<u8>, password: &str) -> Result<Vec<u8>> {
    if password.chars().count() < 10 {
        return Err("Use at least 10 characters.".into());
    }
    let mut salt = [0; 16];
    let mut nonce = [0; 12];
    let rng = SystemRandom::new();
    rng.fill(&mut salt).map_err(error)?;
    rng.fill(&mut nonce).map_err(error)?;
    let mut header = [MAGIC, &salt, &nonce].concat();
    key(password, &salt)?
        .seal_in_place_append_tag(
            aead::Nonce::assume_unique_for_key(nonce),
            aead::Aad::from(&header),
            &mut bytes,
        )
        .map_err(error)?;
    header.append(&mut bytes);
    Ok(header)
}

fn open(bytes: &mut [u8], password: &str) -> Result<()> {
    if bytes.len() < 52 || !bytes.starts_with(MAGIC) {
        return Err(FAILED.into());
    }
    let (header, body) = bytes.split_at_mut(36);
    let nonce = aead::Nonce::try_assume_unique_for_key(&header[24..]).map_err(error)?;
    key(password, &header[8..24])?
        .open_in_place(nonce, aead::Aad::from(&*header), body)
        .map_err(|_| FAILED)?;
    Ok(())
}

pub(super) fn encrypt(source: &Path, destination: &Path, password: &str) -> Result<()> {
    if source.metadata().map_err(error)?.len() > LIMIT {
        return Err("Encrypted backups are limited to 256 MB.".into());
    }
    let encrypted = seal(std::fs::read(source).map_err(error)?, password)?;
    let mut temp =
        NamedTempFile::new_in(destination.parent().ok_or("Choose a folder.")?).map_err(error)?;
    temp.write_all(&encrypted).map_err(error)?;
    temp.as_file().sync_all().map_err(error)?;
    temp.persist(destination).map_err(error)?;
    Ok(())
}
pub(super) fn decrypt(source: &Path, folder: &Path, password: &str) -> Result<NamedTempFile> {
    if source.metadata().map_err(error)?.len() > LIMIT + 52 {
        return Err(FAILED.into());
    }
    let mut bytes = std::fs::read(source).map_err(error)?;
    open(&mut bytes, password)?;
    let mut temp = NamedTempFile::new_in(folder).map_err(error)?;
    temp.write_all(&bytes[36..bytes.len() - 16])
        .map_err(error)?;
    Ok(temp)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn encrypted_export_authenticates_password_and_contents() {
        let password = "test-only password";
        let mut bytes = seal(b"private test".to_vec(), password).unwrap();
        assert!(open(&mut bytes.clone(), "incorrect").is_err());
        let mut damaged = bytes.clone();
        damaged[40] ^= 1;
        assert!(open(&mut damaged, password).is_err());
        open(&mut bytes, password).unwrap();
        assert_eq!(&bytes[36..bytes.len() - 16], b"private test");
    }
}
