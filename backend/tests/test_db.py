from sqlalchemy import text


def test_db_connects_to_test_database(db):
    assert db.execute(text("select current_database()")).scalar() == "flowershop_test"
