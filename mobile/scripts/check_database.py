import re
import sqlite3
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "src/db/database.ts").read_text(encoding="utf-8")


def migration(version: int) -> str:
    match = re.search(
        rf"const MIGRATION_V{version} = `(.*?)`;\n",
        SOURCE,
        re.DOTALL,
    )
    if not match:
        raise AssertionError(f"Migration {version} was not found.")
    return match.group(1)


def execute_statements(connection: sqlite3.Connection, script: str) -> None:
    statement = ""
    for line in script.splitlines():
        statement += line + "\n"
        if sqlite3.complete_statement(statement):
            if statement.strip():
                connection.execute(statement)
            statement = ""
    if statement.strip():
        raise AssertionError(f"Incomplete SQL statement: {statement}")


def apply_migration(connection: sqlite3.Connection, version: int) -> None:
    connection.commit()
    connection.execute("BEGIN IMMEDIATE")
    try:
        execute_statements(connection, migration(version))
        connection.execute(f"PRAGMA user_version = {version}")
        connection.execute("COMMIT")
    except Exception:
        connection.execute("ROLLBACK")
        raise


def expect_integrity_error(label: str, action) -> None:
    try:
        action()
    except sqlite3.IntegrityError:
        return
    raise AssertionError(f"Expected database guard to reject: {label}")


def seed_ticket(connection: sqlite3.Connection, include_operator: bool = True) -> None:
    if include_operator:
        connection.execute("INSERT INTO operators(id, display_name, role) VALUES ('owner', 'Owner', 'owner')")
    connection.execute("INSERT INTO customers(id, name) VALUES ('customer', 'Test customer')")
    connection.execute(
        "INSERT INTO devices(id, customer_id, model, board_revision) VALUES ('device', 'customer', 'Phone X', 'A1')"
    )
    connection.execute(
        """INSERT INTO repair_tickets(id, customer_id, device_id, status)
           VALUES ('ticket', 'customer', 'device', 'intake')"""
    )


def create_approved_quote(
    connection: sqlite3.Connection,
    quote_id: str,
    ticket_id: str,
    revision: int,
    amount: float,
) -> None:
    connection.execute(
        """INSERT INTO ticket_quotes(
             id, ticket_id, revision, total_amount, status, created_by
           ) VALUES (?, ?, ?, ?, 'draft', 'owner')""",
        (quote_id, ticket_id, revision, amount),
    )
    connection.execute(
        "UPDATE ticket_quotes SET status = 'sent' WHERE id = ?",
        (quote_id,),
    )
    connection.execute(
        """UPDATE ticket_quotes
           SET status = 'approved', customer_response = 'Approved by customer',
               responded_at = CURRENT_TIMESTAMP, approved_by = 'owner',
               approved_at = CURRENT_TIMESTAMP
           WHERE id = ?""",
        (quote_id,),
    )


def test_v1_upgrade_preserves_measurement_history() -> None:
    connection = sqlite3.connect(":memory:")
    connection.execute("PRAGMA foreign_keys = ON")
    apply_migration(connection, 1)
    seed_ticket(connection, include_operator=False)
    connection.execute(
        """INSERT INTO measurements(
             id, ticket_id, model, board_revision, test_point, mode, board_state,
             tool, conditions, value, unit, measured_at
           ) VALUES (
             'm1', 'ticket', 'Phone X', 'A1', 'PP_VBAT', 'DC', 'powered',
             'DMM-01', 'room temperature', 4.1, 'V', '2026-12-21'
           )"""
    )
    connection.execute(
        """INSERT INTO measurements(
             id, ticket_id, model, board_revision, test_point, mode, board_state,
             tool, conditions, value, unit, correction_of, measured_at
           ) VALUES (
             'm2', 'ticket', 'Phone X', 'A1', 'PP_VBAT', 'DC', 'powered',
             'DMM-01', 'room temperature', 4.2, 'V', 'm1', '2026-12-21'
           )"""
    )
    connection.execute(
        """INSERT INTO inventory_items(id, sku, name, quantity, unit, unit_cost)
           VALUES ('item', 'SKU-1', 'Test part', 4, 'pcs', 2)"""
    )
    connection.execute(
        """INSERT INTO stock_movements(id, item_id, direction, quantity, unit_cost, reason)
           VALUES ('legacy-adjust', 'item', 'adjust', 2, 2, 'old reconciliation')"""
    )
    connection.execute(
        """INSERT INTO datasheet_references(
             id, model, board_revision, test_point, mode, board_state,
             median, unit, source_name
           ) VALUES (
             'sheet-v', 'Phone X', 'A1', 'PP_VBAT', 'DC', 'powered', 4.1, 'V', 'Manual'
           )"""
    )

    apply_migration(connection, 2)
    apply_migration(connection, 3)

    connection.execute("INSERT INTO operators(id, display_name, role) VALUES ('owner', 'Owner', 'owner')")
    assert connection.execute(
        "SELECT correction_of FROM measurements WHERE id = 'm2'"
    ).fetchone() == ("m1",)
    expect_integrity_error(
        "second correction of the same reading",
        lambda: connection.execute(
            """INSERT INTO measurements(
                 id, ticket_id, model, board_revision, test_point, mode, board_state,
                 tool, conditions, value, unit, correction_of, measured_at
               ) VALUES (
                 'm2b', 'ticket', 'Phone X', 'A1', 'PP_VBAT', 'DC', 'powered',
                 'DMM-01', 'room temperature', 4.3, 'V', 'm1', '2026-12-21'
               )"""
        ),
    )
    connection.execute(
        """INSERT INTO measurements(
             id, ticket_id, model, board_revision, test_point, mode, board_state,
             tool, conditions, value, unit, correction_of, measured_at
           ) VALUES (
             'm2-correction', 'ticket', 'Phone X', 'A1', 'PP_VBAT', 'DC', 'powered',
             'DMM-02', 'probe reseated', 4.25, 'V', 'm2', '2026-12-21'
           )"""
    )
    assert connection.execute(
        "SELECT direction, quantity FROM stock_movements WHERE id = 'legacy-adjust'"
    ).fetchone() == ("legacy_adjust", 2.0)
    connection.execute(
        """INSERT INTO datasheet_references(
             id, model, board_revision, test_point, mode, board_state,
             median, unit, source_name
           ) VALUES (
             'sheet-mv', 'Phone X', 'A1', 'PP_VBAT', 'DC', 'powered', 4100, 'mV', 'Manual'
           )"""
    )
    assert connection.execute(
        """SELECT COUNT(*) FROM datasheet_references
           WHERE model = 'Phone X' AND board_revision = 'A1'
             AND test_point = 'PP_VBAT' AND mode = 'DC' AND board_state = 'powered'"""
    ).fetchone() == (2,)
    connection.execute(
        """INSERT INTO measurements(
             id, ticket_id, model, board_revision, test_point, mode, board_state,
             tool, conditions, value, unit, measured_at
           ) VALUES (
             'm3', 'ticket', 'Phone X', 'A1', 'PP_NEG', 'DC', 'powered',
             'DMM-01', 'reverse polarity', -0.3, 'V', '2026-12-21'
           )"""
    )
    expect_integrity_error(
        "non-finite measurement",
        lambda: connection.execute(
            """INSERT INTO measurements(
                 id, ticket_id, model, board_revision, test_point, mode, board_state,
                 tool, conditions, value, unit, measured_at
               ) VALUES (
                 'm-infinite', 'ticket', 'Phone X', 'A1', 'PP_INF', 'DC', 'powered',
                 'DMM-01', 'test', 1e999, 'V', '2026-12-21'
               )"""
        ),
    )
    assert connection.execute("PRAGMA foreign_key_check").fetchall() == []
    connection.close()


def test_workflow_and_immutable_data_guards() -> None:
    connection = sqlite3.connect(":memory:")
    connection.execute("PRAGMA foreign_keys = ON")
    apply_migration(connection, 1)
    apply_migration(connection, 2)
    apply_migration(connection, 3)
    seed_ticket(connection)
    connection.execute(
        "INSERT INTO operators(id, display_name, role) VALUES ('tech', 'Technician', 'technician')"
    )
    connection.execute(
        """INSERT INTO inventory_items(id, sku, name, quantity, unit, unit_cost, min_quantity)
           VALUES ('part', 'P-100', 'Connector', 3, 'pcs', 10, 1)"""
    )
    expect_integrity_error(
        "technician cannot receive stock",
        lambda: connection.execute(
            """INSERT INTO stock_movements(
                 id, item_id, direction, quantity, unit_cost, reason, recorded_by
               ) VALUES ('unauthorized-receipt', 'part', 'in', 1, 1, 'Unauthorized', 'tech')"""
        ),
    )
    connection.execute(
        """INSERT INTO stock_movements(
             id, item_id, direction, quantity, unit_cost, reason, recorded_by
           ) VALUES ('receive', 'part', 'in', 2, 20, 'Purchase receipt', 'owner')"""
    )
    assert connection.execute(
        "SELECT quantity, unit_cost FROM inventory_items WHERE id = 'part'"
    ).fetchone() == (5.0, 14.0)
    connection.execute(
        """INSERT INTO measurements(
             id, ticket_id, model, board_revision, test_point, mode, board_state,
             tool, conditions, value, unit, measured_at
           ) VALUES (
             'm1', 'ticket', 'Phone X', 'A1', 'PP_VBAT', 'DC', 'powered',
             'DMM-01', 'room temperature', -0.2, 'V', '2026-12-21'
           )"""
    )
    expect_integrity_error(
        "measurement update",
        lambda: connection.execute("UPDATE measurements SET value = 2 WHERE id = 'm1'"),
    )
    expect_integrity_error(
        "measurement deletion",
        lambda: connection.execute("DELETE FROM measurements WHERE id = 'm1'"),
    )
    expect_integrity_error(
        "invalid ticket transition",
        lambda: connection.execute("UPDATE repair_tickets SET status = 'ready' WHERE id = 'ticket'"),
    )
    expect_integrity_error(
        "ticket deletion",
        lambda: connection.execute("DELETE FROM repair_tickets WHERE id = 'ticket'"),
    )

    connection.execute(
        """INSERT INTO ticket_quotes(
             id, ticket_id, revision, total_amount, status, created_by
           ) VALUES ('quote', 'ticket', 1, 100, 'draft', 'owner')"""
    )
    connection.execute("UPDATE ticket_quotes SET status = 'sent' WHERE id = 'quote'")
    expect_integrity_error(
        "sent quote amount edit",
        lambda: connection.execute("UPDATE ticket_quotes SET total_amount = 110 WHERE id = 'quote'"),
    )
    expect_integrity_error(
        "technician cannot approve a quote",
        lambda: connection.execute(
            """UPDATE ticket_quotes
               SET status = 'approved', customer_response = 'Approved',
                   approved_by = 'tech', approved_at = CURRENT_TIMESTAMP
               WHERE id = 'quote'"""
        ),
    )
    connection.execute(
        """UPDATE ticket_quotes
           SET status = 'approved', customer_response = 'Approved',
               responded_at = CURRENT_TIMESTAMP, approved_by = 'owner',
               approved_at = CURRENT_TIMESTAMP
           WHERE id = 'quote'"""
    )
    expect_integrity_error(
        "approved quote response edit",
        lambda: connection.execute(
            "UPDATE ticket_quotes SET customer_response = 'Changed' WHERE id = 'quote'"
        ),
    )
    expect_integrity_error(
        "quote deletion",
        lambda: connection.execute("DELETE FROM ticket_quotes WHERE id = 'quote'"),
    )
    expect_integrity_error(
        "multiple approved quotes",
        lambda: create_approved_quote(connection, 'quote-2', 'ticket', 2, 120),
    )
    connection.execute(
        """INSERT INTO customers(id, name) VALUES ('customer-2', 'Other customer')"""
    )
    connection.execute(
        """INSERT INTO devices(id, customer_id, model) VALUES ('device-2', 'customer-2', 'Phone Y')"""
    )
    connection.execute(
        """INSERT INTO repair_tickets(id, customer_id, device_id, status)
           VALUES ('ticket-2', 'customer-2', 'device-2', 'intake')"""
    )
    create_approved_quote(connection, 'quote-other', 'ticket-2', 1, 50)
    expect_integrity_error(
        "quote from another ticket",
        lambda: connection.execute(
            """INSERT INTO repair_authorizations(
                 id, ticket_id, authorization_type, quote_id, recorded_by
               ) VALUES ('wrong-authorization', 'ticket', 'quote_approved', 'quote-other', 'owner')"""
        ),
    )
    expect_integrity_error(
        "no-charge authorization by technician",
        lambda: connection.execute(
            """INSERT INTO repair_authorizations(
                 id, ticket_id, authorization_type, note, recorded_by
               ) VALUES ('tech-waiver', 'ticket', 'no_charge', 'No charge', 'tech')"""
        ),
    )
    connection.execute(
        """INSERT INTO repair_authorizations(
             id, ticket_id, authorization_type, note, recorded_by
           ) VALUES ('owner-waiver', 'ticket', 'no_charge', 'Warranty goodwill', 'owner')"""
    )
    expect_integrity_error(
        "authorization update",
        lambda: connection.execute("UPDATE repair_authorizations SET note = 'Changed' WHERE id = 'owner-waiver'"),
    )
    connection.execute(
        """INSERT INTO repair_authorizations(
             id, ticket_id, authorization_type, quote_id, recorded_by
           ) VALUES ('authorization', 'ticket', 'quote_approved', 'quote', 'owner')"""
    )
    connection.execute(
        "UPDATE repair_tickets SET status = 'diagnosing', updated_by = 'owner' WHERE id = 'ticket'"
    )
    connection.execute(
        "UPDATE repair_tickets SET status = 'in_repair', updated_by = 'owner' WHERE id = 'ticket'"
    )
    expect_integrity_error(
        "quality check outside QC",
        lambda: connection.execute(
            """INSERT INTO quality_checks(
                 id, ticket_id, check_key, label, result, required, inspector_id
               ) VALUES ('qc-wrong-stage', 'ticket', 'stage', 'Stage', 'pass', 1, 'owner')"""
        ),
    )
    connection.execute(
        """INSERT INTO donor_boards(id, model, board_revision, state, location)
           VALUES ('donor', 'Phone X', 'A1', 'tested_good', 'Shelf A')"""
    )
    connection.execute(
        """INSERT INTO harvested_parts(
             id, donor_board_id, reference, state, location, test_evidence
           ) VALUES (
             'harvested', 'donor', 'U2101', 'tested_good', 'Bin 2', 'Diode check passed'
           )"""
    )
    connection.execute(
        """INSERT INTO part_usages(id, harvested_part_id, ticket_id, operation, note)
           VALUES ('usage-1', 'harvested', 'ticket', 'replace', 'Verified replacement')"""
    )
    expect_integrity_error(
        "reuse of one harvested part",
        lambda: connection.execute(
            """INSERT INTO part_usages(id, harvested_part_id, ticket_id, operation, note)
               VALUES ('usage-2', 'harvested', 'ticket', 'replace', 'Duplicate use')"""
        ),
    )
    connection.execute(
        """INSERT INTO risk_factors(id, ticket_id, factor_key, factor_label, points, evidence, source_type)
           VALUES ('risk-factor', 'ticket', 'liquid', 'Liquid evidence', 30, 'Corrosion', 'symptom')"""
    )
    connection.execute(
        """INSERT INTO risk_assessments(id, ticket_id, score, level, confidence, sample_count)
           VALUES ('risk', 'ticket', 30, 'medium', 'low_confidence', 0)"""
    )
    connection.execute(
        """INSERT INTO learning_notes(id, ticket_id, category, assumption, truth, early_check)
           VALUES ('lesson', 'ticket', 'failure', 'Assumption', 'Finding', 'Early test')"""
    )
    expect_integrity_error(
        "risk factor update",
        lambda: connection.execute("UPDATE risk_factors SET points = 50 WHERE id = 'risk-factor'"),
    )
    expect_integrity_error(
        "learning note deletion",
        lambda: connection.execute("DELETE FROM learning_notes WHERE id = 'lesson'"),
    )
    expect_integrity_error(
        "stock issue greater than available quantity",
        lambda: connection.execute(
            """INSERT INTO stock_movements(
                 id, item_id, ticket_id, direction, quantity, unit_cost, reason, recorded_by
               ) VALUES ('too-much', 'part', 'ticket', 'out', 6, 14, 'Over issue', 'tech')"""
        ),
    )
    connection.execute(
        """INSERT INTO stock_movements(
             id, item_id, ticket_id, direction, quantity, unit_cost, reason, recorded_by
           ) VALUES ('issue', 'part', 'ticket', 'out', 2, 14, 'Repair part', 'tech')"""
    )
    connection.execute(
        """INSERT INTO ticket_cost_items(
             id, ticket_id, inventory_item_id, kind, description, quantity, unit,
             unit_cost, source_event_id, created_by
           ) VALUES (
             'cost', 'ticket', 'part', 'part', 'Used connector', 2, 'pcs',
             14, 'issue', 'tech'
           )"""
    )
    assert connection.execute(
        "SELECT quantity FROM inventory_items WHERE id = 'part'"
    ).fetchone() == (3.0,)
    connection.execute(
        "UPDATE repair_tickets SET status = 'qc', updated_by = 'owner' WHERE id = 'ticket'"
    )
    connection.execute(
        """INSERT INTO stock_movements(
             id, item_id, direction, quantity, unit_cost, reason,
             counted_quantity, recorded_by
           ) VALUES ('count', 'part', 'adjust', 3, 14, 'Physical count', 0, 'owner')"""
    )
    assert connection.execute(
        "SELECT quantity FROM inventory_items WHERE id = 'part'"
    ).fetchone() == (0.0,)
    assert connection.execute(
        "SELECT COUNT(*) FROM v_inventory_reorder WHERE id = 'part'"
    ).fetchone() == (1,)
    assert connection.execute(
        "SELECT estimated_margin FROM v_ticket_margin WHERE ticket_id = 'ticket'"
    ).fetchone() == (72.0,)
    expect_integrity_error(
        "stock movement update",
        lambda: connection.execute("UPDATE stock_movements SET quantity = 1 WHERE id = 'issue'"),
    )
    expect_integrity_error(
        "stock movement deletion",
        lambda: connection.execute("DELETE FROM stock_movements WHERE id = 'issue'"),
    )

    connection.execute(
        """INSERT INTO cases(id, ticket_id, title, status)
           VALUES ('case', 'ticket', 'No power', 'open')"""
    )
    expect_integrity_error(
        "park case without evidence",
        lambda: connection.execute("UPDATE cases SET status = 'parked' WHERE id = 'case'"),
    )
    connection.execute(
        """UPDATE cases
           SET status = 'parked', summary = 'Measured standby rail',
               exclusions = 'Battery', exclusion_reasons = 'Battery tested',
               next_hypothesis = 'Inspect enable path'
           WHERE id = 'case'"""
    )
    expect_integrity_error(
        "solve case without evidence",
        lambda: connection.execute("UPDATE cases SET status = 'solved' WHERE id = 'case'"),
    )
    expect_integrity_error(
        "case deletion",
        lambda: connection.execute("DELETE FROM cases WHERE id = 'case'"),
    )
    expect_integrity_error(
        "ready without required quality checks",
        lambda: connection.execute(
            "UPDATE repair_tickets SET status = 'ready', updated_by = 'owner' WHERE id = 'ticket'"
        ),
    )
    connection.execute(
        """INSERT INTO quality_checks(
             id, ticket_id, check_key, label, result, required, inspector_id
           ) VALUES (
             'qc-fail', 'ticket', 'basic_function', 'Basic function', 'fail', 1, 'owner'
           )"""
    )
    expect_integrity_error(
        "failed QC cannot be released",
        lambda: connection.execute(
            "UPDATE repair_tickets SET status = 'ready', updated_by = 'owner' WHERE id = 'ticket'"
        ),
    )
    connection.execute(
        "UPDATE repair_tickets SET status = 'in_repair', updated_by = 'owner' WHERE id = 'ticket'"
    )
    connection.execute(
        "UPDATE repair_tickets SET status = 'qc', updated_by = 'owner' WHERE id = 'ticket'"
    )
    connection.execute(
        """INSERT INTO quality_checks(
             id, ticket_id, supersedes_id, check_key, label, result, required,
             evidence, inspector_id
           ) VALUES (
             'qc-pass', 'ticket', 'qc-fail', 'basic_function', 'Basic function',
             'pass', 1, 'Retested after repair', 'tech'
           )"""
    )
    expect_integrity_error(
        "quality result update",
        lambda: connection.execute("UPDATE quality_checks SET result = 'pass' WHERE id = 'qc-fail'"),
    )
    expect_integrity_error(
        "quality result deletion",
        lambda: connection.execute("DELETE FROM quality_checks WHERE id = 'qc-fail'"),
    )
    expect_integrity_error(
        "technician cannot release QC",
        lambda: connection.execute(
            "UPDATE repair_tickets SET status = 'ready', updated_by = 'tech' WHERE id = 'ticket'"
        ),
    )
    connection.execute(
        "UPDATE repair_tickets SET status = 'ready', updated_by = 'owner' WHERE id = 'ticket'"
    )
    expect_integrity_error(
        "delivery without timestamp",
        lambda: connection.execute(
            "UPDATE repair_tickets SET status = 'delivered', updated_by = 'owner' WHERE id = 'ticket'"
        ),
    )
    connection.execute(
        """UPDATE repair_tickets
           SET status = 'delivered', delivered_at = CURRENT_TIMESTAMP, updated_by = 'owner'
           WHERE id = 'ticket'"""
    )
    assert connection.execute(
        "SELECT COUNT(*) FROM ticket_events WHERE ticket_id = 'ticket'"
    ).fetchone() == (10,)
    connection.execute(
        """INSERT INTO audit_log(entity_type, entity_id, actor_id, action)
           VALUES ('test', 'record', 'owner', 'created')"""
    )
    expect_integrity_error(
        "audit log update",
        lambda: connection.execute("UPDATE audit_log SET action = 'changed' WHERE entity_id = 'record'"),
    )
    expect_integrity_error(
        "audit log deletion",
        lambda: connection.execute("DELETE FROM audit_log WHERE entity_id = 'record'"),
    )
    assert connection.execute("PRAGMA foreign_key_check").fetchall() == []
    connection.close()


def main() -> None:
    test_v1_upgrade_preserves_measurement_history()
    test_workflow_and_immutable_data_guards()
    print("Database migrations, workflow gates, audit events, and immutable records passed.")


if __name__ == "__main__":
    main()
