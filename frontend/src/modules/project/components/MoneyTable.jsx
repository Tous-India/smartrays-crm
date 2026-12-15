import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Table } from "antd";
import { DownOutlined } from "@ant-design/icons";
import useIsPhone from "../../../hooks/useIsPhone";
import { formatAmount } from "../../expense/constants/expense.constants";

/**
 * Money rows with a totals row (owner, 15 Dec 2026), for projects and for
 * customers. Every row is on the page, so the totals are always those of the
 * rows shown. A row opens its record; on a phone it shows the name and what is
 * pending, and a tap shows the rest.
 *
 * Columns: { key, title, value(row), render?(row), total?, count? }. `total`
 * adds the column up; `count` marks a plain number, not rupees. The first
 * column is the name; on a phone the second goes under it when
 * `secondIsSubtitle`, and "pending" is the figure beside it.
 */
function MoneyTable({ rows, idOf, linkTo, columns, secondIsSubtitle = false }) {
  const isPhone = useIsPhone();
  const navigate = useNavigate();
  const totals = columns.filter((column) => column.total);
  const sum = (column) => {
    const value = rows.reduce((total, row) => total + (Number(column.value(row)) || 0), 0);
    return column.count ? value : formatAmount(value);
  };

  if (isPhone) {
    return (
      <div className="overflow-hidden rounded-lg border border-ink-200 bg-white">
        {rows.map((row) => (
          <PhoneRow key={idOf(row)} id={idOf(row)} to={linkTo(row)} row={row} columns={columns} secondIsSubtitle={secondIsSubtitle} />
        ))}
        {totals.length > 0 && (
          <div className="bg-ink-50 px-3 py-2 text-sm" data-testid="money-totals">
            <div className="font-semibold">Total ({rows.length})</div>
            {totals.map((column) => (
              <div key={column.key} className="flex justify-between gap-3">
                <span className="text-ink-500">{column.title}</span>
                <span className="font-semibold tabular-nums">{sum(column)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Table
      size="small"
      // Eleven columns fit a 1440 px screen: names wrap, money never does.
      className="[&_.ant-table-cell]:!px-1.5 [&_.ant-table]:!text-[13px]"
      dataSource={rows}
      rowKey={idOf}
      pagination={false}
      showSorterTooltip={false}
      scroll={{ x: 1040 }}
      onRow={(row) => ({
        "data-testid": `money-row-${idOf(row)}`,
        className: "cursor-pointer",
        onClick: () => navigate(linkTo(row)),
      })}
      columns={columns.map((column, index) => ({
        key: column.key,
        title: column.title,
        align: column.total ? "right" : "left",
        sorter: (a, b) => compare(column.value(a), column.value(b)),
        render: (_, row) =>
          index === 0 ? (
            // A real link too: the keyboard, and "open in a new tab".
            <Link to={linkTo(row)} className="font-semibold text-ink-900" onClick={(event) => event.stopPropagation()}>
              {show(column, row)}
            </Link>
          ) : (
            <span className={column.total ? "whitespace-nowrap tabular-nums" : ""}>{show(column, row)}</span>
          ),
      }))}
      summary={() =>
        totals.length > 0 ? (
          <Table.Summary.Row className="bg-ink-50 font-semibold" data-testid="money-totals">
            {columns.map((column, index) => (
              <Table.Summary.Cell key={column.key} index={index} align={column.total ? "right" : "left"}>
                {index === 0 && <span className="whitespace-nowrap">Total ({rows.length})</span>}
                {column.total && <span className="whitespace-nowrap tabular-nums">{sum(column)}</span>}
              </Table.Summary.Cell>
            ))}
          </Table.Summary.Row>
        ) : null
      }
    />
  );
}

function show(column, row) {
  return column.render ? column.render(row) : column.value(row) || "—";
}

function compare(a, b) {
  if (typeof a === "number" || typeof b === "number") return (a || 0) - (b || 0);
  return String(a || "").localeCompare(String(b || ""));
}

function PhoneRow({ id, to, row, columns, secondIsSubtitle }) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, second] = columns;
  const pending = columns.find((column) => column.key === "pending");
  const rest = columns.filter((column) => column !== name && column !== pending && !(secondIsSubtitle && column === second));
  return (
    <div className="border-b border-ink-200" data-testid={`money-row-${id}`}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-3 py-2 text-left text-sm"
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold">{show(name, row)}</span>
          {secondIsSubtitle && <span className="block truncate text-xs text-ink-500">{second.value(row)}</span>}
        </span>
        {pending && (
          <span className="text-right">
            <span className="block text-[11px] text-ink-500">Pending</span>
            <span className="font-semibold tabular-nums">{show(pending, row)}</span>
          </span>
        )}
        <DownOutlined className={`text-xs text-ink-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div className="px-3 pb-3 text-sm">
          {rest.map((column) => (
            <div key={column.key} className="flex justify-between gap-3 py-0.5">
              <span className="text-ink-500">{column.title}</span>
              <span className="text-right">{show(column, row)}</span>
            </div>
          ))}
          <Link to={to} className="mt-1 inline-block font-semibold">
            Open
          </Link>
        </div>
      )}
    </div>
  );
}

export default MoneyTable;
