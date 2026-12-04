use super::*;

#[test]
fn long_score_import_has_more_time_than_an_ordinary_check() {
    let work = Work::Import(ImportWork {
        model_service: None,
        model_service_config: None,
        title: "Long score".into(),
        format: InputFormat::Ly,
        author: "test".into(),
        confirmation: None,
        expect: None,
        reference: None,
        bytes: Vec::new(),
    });
    assert!(job_timeout(&work) > job_timeout(&Work::Check));
    assert!(job_timeout(&work) < Duration::from_secs(10 * 60));
    let Work::Import(mut import) = work else {
        unreachable!()
    };
    import.format = InputFormat::Pdf;
    assert_eq!(
        job_timeout(&Work::Import(import)),
        Duration::from_secs(30 * 60)
    );
}
