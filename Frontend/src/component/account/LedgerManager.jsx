import React, { useEffect, useState } from "react";
import { apiAuthenticated } from "../../http";
import attachPreetiToUnicodeEx from "../../nepaliextensionjs/preetiToUnicodeEx";

const LedgerManager = () => {
  const [ledgers, setLedgers] = useState([]);
  const [ledgerCount, setLedgerCount] = useState(0);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerLimit, setLedgerLimit] = useState(10);
  const [groups, setGroups] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    nameNp: "",
    groupId: "",
    openingDebit: "",
    openingCredit: "",
    isCashBank: false,
  });
  const [editId, setEditId] = useState(null);
  const [originalEditForm, setOriginalEditForm] = useState(null);
  const [editForm, setEditForm] = useState({
    code: "",
    name: "",
    nameNp: "",
    groupId: "",
    openingDebit: "",
    openingCredit: "",
    isCashBank: false,
  });
  const nameNpRef = React.useRef(null);
  const editNameNpRef = React.useRef(null);
  const detachNepali = React.useRef(() => {});
  const detachEditNepali = React.useRef(() => {});

  // Check if edit form has changed from original values
  const hasEditChanged = () => {
    if (!editId || !originalEditForm) return false;

    return (
      editForm.code !== originalEditForm.code ||
      editForm.name !== originalEditForm.name ||
      editForm.nameNp !== originalEditForm.nameNp ||
      editForm.groupId !== originalEditForm.groupId ||
      editForm.openingDebit !== originalEditForm.openingDebit ||
      editForm.openingCredit !== originalEditForm.openingCredit ||
      editForm.isCashBank !== originalEditForm.isCashBank
    );
  };

  const load = async () => {
    const [lg, gp] = await Promise.all([
      apiAuthenticated.get(
        `/account/ledgers?page=${ledgerPage}&limit=${ledgerLimit}`
      ),
      apiAuthenticated.get("/account/groups"),
    ]);
    setLedgers(lg.data.rows);
    setLedgerCount(lg.data.count);
    // Support both array and paginated object response for groups
    if (Array.isArray(gp.data)) {
      setGroups(gp.data);
    } else if (gp.data && Array.isArray(gp.data.rows)) {
      setGroups(gp.data.rows);
    } else {
      setGroups([]);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [ledgerPage, ledgerLimit]);

  useEffect(() => {
    const attach = () => {
      if (nameNpRef.current) {
        try {
          if (detachNepali.current) detachNepali.current();
          detachNepali.current = attachPreetiToUnicodeEx(nameNpRef.current, {
            valueSetter: (v) => setForm((f) => ({ ...f, nameNp: v })),
            charOnly: true,
          });
        } catch (_) {}
      }
    };
    attach();
    const onLayoutChange = () => attach();
    window.addEventListener("nepali-layout-changed", onLayoutChange);
    return () => {
      window.removeEventListener("nepali-layout-changed", onLayoutChange);
      try {
        detachNepali.current();
      } catch (_) {}
    };
  }, []);

  useEffect(() => {
    const attachEdit = () => {
      if (editNameNpRef.current) {
        try {
          if (detachEditNepali.current) detachEditNepali.current();
          detachEditNepali.current = attachPreetiToUnicodeEx(
            editNameNpRef.current,
            {
              valueSetter: (v) => setEditForm((f) => ({ ...f, nameNp: v })),
              charOnly: true,
            }
          );
        } catch (_) {}
      }
    };
    attachEdit();
    const onLayoutChange = () => attachEdit();
    window.addEventListener("nepali-layout-changed", onLayoutChange);
    return () => {
      window.removeEventListener("nepali-layout-changed", onLayoutChange);
      try {
        detachEditNepali.current();
      } catch (_) {}
    };
  }, [editId]);

  const checkDuplicateCode = (code, excludeId = null) => {
    return ledgers.some(
      (ledger) => ledger.code === code && ledger.id !== excludeId
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.code || !form.name || !form.groupId) return;

    // Check for duplicate code
    if (checkDuplicateCode(form.code)) {
      setValidationError("Code already exists. Please use a different code.");
      return;
    }

    setValidationError("");
    try {
      setSubmitting(true);
      await apiAuthenticated.post("/account/ledgers", {
        code: form.code,
        name: form.name,
        nameNp: form.nameNp || null,
        groupId: Number(form.groupId),
        openingDebit: Number(form.openingDebit || 0),
        openingCredit: Number(form.openingCredit || 0),
        isCashBank: !!form.isCashBank,
      });
      setForm({
        code: "",
        name: "",
        nameNp: "",
        groupId: "",
        openingDebit: "",
        openingCredit: "",
        isCashBank: false,
      });
      setValidationError("");
      await load();
    } catch (error) {
      setValidationError(
        error?.response?.data?.message || "Failed to create ledger"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete ledger?")) return;
    try {
      await apiAuthenticated.delete(`/account/ledgers/${id}`);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to delete");
    }
  };

  const startEdit = (ledger) => {
    setEditId(ledger.id);
    const editData = {
      code: ledger.code,
      name: ledger.name,
      nameNp: ledger.nameNp || "",
      groupId: ledger.groupId,
      openingDebit: ledger.openingDebit,
      openingCredit: ledger.openingCredit,
      isCashBank: !!ledger.isCashBank,
    };
    setEditForm(editData);
    setOriginalEditForm(JSON.parse(JSON.stringify(editData))); // Deep copy for comparison
    setValidationError("");
  };

  const cancelEdit = () => {
    setEditId(null);
    setOriginalEditForm(null);
    setEditForm({
      code: "",
      name: "",
      nameNp: "",
      groupId: "",
      openingDebit: "",
      openingCredit: "",
      isCashBank: false,
    });
    setValidationError("");
  };

  const submitEdit = async (e) => {
    e.preventDefault();
    if (!editForm.code || !editForm.name || !editForm.groupId) return;

    // Check for duplicate code (excluding current ledger)
    if (checkDuplicateCode(editForm.code, editId)) {
      setValidationError("Code already exists. Please use a different code.");
      return;
    }

    setValidationError("");
    try {
      await apiAuthenticated.put(`/account/ledgers/${editId}`, {
        code: editForm.code,
        name: editForm.name,
        nameNp: editForm.nameNp || null,
        groupId: Number(editForm.groupId),
        openingDebit: Number(editForm.openingDebit || 0),
        openingCredit: Number(editForm.openingCredit || 0),
        isCashBank: !!editForm.isCashBank,
      });
      await load();
      setValidationError("");
      cancelEdit();
    } catch (error) {
      setValidationError(error?.response?.data?.message || "Failed to update");
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-xl font-semibold mb-4">Ledgers</h2>
      <form
        onSubmit={submit}
        className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-white p-4 rounded shadow mb-6"
      >
        <input
          type="number"
          className="border p-2 rounded"
          placeholder="Code"
          value={form.code}
          onChange={(e) => {
            setForm({ ...form, code: e.target.value });
            if (validationError) setValidationError("");
          }}
          required
        />
        <input
          className="border p-2 rounded"
          placeholder="Name (English)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <input
          className="border p-2 rounded"
          placeholder="Name (Nepali)"
          value={form.nameNp}
          ref={nameNpRef}
          onChange={(e) => setForm({ ...form, nameNp: e.target.value })}
        />
        <select
          className="border p-2 rounded"
          value={form.groupId}
          onChange={(e) => setForm({ ...form, groupId: e.target.value })}
        >
          <option value="">Select Group</option>
          {(Array.isArray(groups) ? groups : []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} ({g.type})
            </option>
          ))}
        </select>
        <input
          className="border p-2 rounded"
          placeholder="Opening Debit"
          type="number"
          step="0.01"
          value={form.openingDebit}
          onChange={(e) => setForm({ ...form, openingDebit: e.target.value })}
        />
        <input
          className="border p-2 rounded"
          placeholder="Opening Credit"
          type="number"
          step="0.01"
          value={form.openingCredit}
          onChange={(e) => setForm({ ...form, openingCredit: e.target.value })}
        />
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.isCashBank}
            onChange={(e) => setForm({ ...form, isCashBank: e.target.checked })}
          />{" "}
          Cash/Bank
        </label>
        <div className="md:col-span-5">
          <button
            type="submit"
            className="bg-indigo-600 text-white px-4 py-2 rounded disabled:opacity-50"
            disabled={submitting}
          >
            {submitting && (
              <svg
                className="animate-spin h-4 w-4 mr-2 inline text-white"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                />
              </svg>
            )}
            {submitting ? "Adding..." : "Add Ledger"}
          </button>
          {validationError && (
            <div className="mt-2 text-red-600 text-sm">{validationError}</div>
          )}
        </div>
      </form>

      <div className="bg-white rounded shadow">
        <div className="p-3 border-b font-medium">Existing Ledgers</div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="p-2">Code</th>
                <th className="p-2">Name</th>
                <th className="p-2">Group</th>
                <th className="p-2">Open Dr</th>
                <th className="p-2">Open Cr</th>
                <th className="p-2">Cash/Bank</th>
                <th className="p-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {ledgers.map((l) => (
                <tr key={l.id} className="border-t">
                  {editId === l.id ? (
                    <>
                      <td className="p-2">
                        <input
                          className="border p-1 rounded w-20"
                          value={editForm.code}
                          onChange={(e) => {
                            setEditForm({ ...editForm, code: e.target.value });
                            if (validationError) setValidationError("");
                          }}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          className="border p-1 rounded w-32"
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm({ ...editForm, name: e.target.value })
                          }
                        />
                        <input
                          className="border p-1 rounded w-24 ml-1"
                          value={editForm.nameNp}
                          ref={editNameNpRef}
                          onChange={(e) =>
                            setEditForm({ ...editForm, nameNp: e.target.value })
                          }
                          placeholder="Nepali"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          className="border p-1 rounded"
                          value={editForm.groupId}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              groupId: e.target.value,
                            })
                          }
                        >
                          <option value="">Select Group</option>
                          {(Array.isArray(groups) ? groups : []).map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name} ({g.type})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          className="border p-1 rounded w-20"
                          type="number"
                          step="0.01"
                          value={editForm.openingDebit}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              openingDebit: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td className="p-2">
                        <input
                          className="border p-1 rounded w-20"
                          type="number"
                          step="0.01"
                          value={editForm.openingCredit}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              openingCredit: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="checkbox"
                          checked={editForm.isCashBank}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              isCashBank: e.target.checked,
                            })
                          }
                        />
                        Cash/Bank
                      </td>
                      <td className="p-2">
                        <div className="flex space-x-2">
                          <button
                            className="p-2 rounded-full bg-white group hover:bg-green-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            onClick={submitEdit}
                            disabled={!hasEditChanged()}
                            title="Save"
                          >
                            <svg
                              className="w-5 h-5 text-green-500 group-hover:text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                          <button
                            className="p-2 rounded-full bg-white group hover:bg-gray-600 transition-all"
                            onClick={cancelEdit}
                            title="Cancel"
                          >
                            <svg
                              className="w-5 h-5 text-gray-500 group-hover:text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="p-2">{l.code}</td>
                      <td className="p-2">
                        {l.name}
                        {l.nameNp ? ` (${l.nameNp})` : ""}
                      </td>
                      <td className="p-2">
                        {(Array.isArray(groups) ? groups : []).find(
                          (g) => g.id === l.groupId
                        )?.name || "-"}
                      </td>
                      <td className="p-2">
                        {Number(l.openingDebit || 0).toFixed(2)}
                      </td>
                      <td className="p-2">
                        {Number(l.openingCredit || 0).toFixed(2)}
                      </td>
                      <td className="p-2">{l.isCashBank ? "Yes" : "No"}</td>
                      <td className="p-2">
                        <div className="flex space-x-2">
                          <button
                            className="p-2 rounded-full bg-white group hover:bg-indigo-600 transition-all"
                            onClick={() => startEdit(l)}
                            title="Edit"
                          >
                            <svg
                              className="w-5 h-5 cursor-pointer group-hover:fill-white"
                              viewBox="0 0 20 20"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                className="fill-indigo-500 group-hover:fill-white"
                                d="M9.53414 8.15675L8.96459 7.59496L8.96459 7.59496L9.53414 8.15675ZM13.8911 3.73968L13.3215 3.17789V3.17789L13.8911 3.73968ZM16.3154 3.75892L15.7367 4.31126L15.7367 4.31127L16.3154 3.75892ZM16.38 3.82658L16.9587 3.27423L16.9587 3.27423L16.38 3.82658ZM16.3401 6.13595L15.7803 5.56438L16.3401 6.13595ZM11.9186 10.4658L12.4784 11.0374L11.9186 10.4658ZM11.1223 10.9017L10.9404 10.1226V10.1226L11.1223 10.9017ZM9.07259 10.9951L8.52556 11.5788L8.52556 11.5788L9.07259 10.9951ZM9.09713 8.9664L9.87963 9.1328V9.1328L9.09713 8.9664ZM9.05721 10.9803L8.49542 11.5498H8.49542L9.05721 10.9803ZM17.1679 4.99458L16.368 4.98075V4.98075L17.1679 4.99458ZM15.1107 2.8693L15.1171 2.06932L15.1107 2.8693ZM9.22851 8.51246L8.52589 8.12992L8.52452 8.13247L9.22851 8.51246ZM9.22567 8.51772L8.52168 8.13773L8.5203 8.1403L9.22567 8.51772ZM11.5684 10.7654L11.9531 11.4668L11.9536 11.4666L11.5684 10.7654ZM11.5669 10.7662L11.9507 11.4681L11.9516 11.4676L11.5669 10.7662ZM11.3235 3.30005C11.7654 3.30005 12.1235 2.94188 12.1235 2.50005C12.1235 2.05822 11.7654 1.70005 11.3235 1.70005V3.30005ZM18.3 9.55887C18.3 9.11705 17.9418 8.75887 17.5 8.75887C17.0582 8.75887 16.7 9.11705 16.7 9.55887H18.3ZM3.47631 16.5237L4.042 15.9581H4.042L3.47631 16.5237ZM16.5237 16.5237L15.958 15.9581L15.958 15.9581L16.5237 16.5237ZM10.1037 8.71855L14.4606 4.30148L13.3215 3.17789L8.96459 7.59496L10.1037 8.71855ZM15.7367 4.31127L15.8013 4.37893L16.9587 3.27423L16.8941 3.20657L15.7367 4.31127ZM15.7803 5.56438L11.3589 9.89426L12.4784 11.0374L16.8998 6.70753L15.7803 5.56438ZM10.9404 10.1226C10.3417 10.2624 9.97854 10.3452 9.72166 10.3675C9.47476 10.3888 9.53559 10.3326 9.61962 10.4113L8.52556 11.5788C8.9387 11.966 9.45086 11.9969 9.85978 11.9615C10.2587 11.9269 10.7558 11.8088 11.3042 11.6807L10.9404 10.1226ZM8.31462 8.8C8.19986 9.33969 8.09269 9.83345 8.0681 10.2293C8.04264 10.6393 8.08994 11.1499 8.49542 11.5498L9.619 10.4107C9.70348 10.494 9.65043 10.5635 9.66503 10.3285C9.6805 10.0795 9.75378 9.72461 9.87963 9.1328L8.31462 8.8ZM9.61962 10.4113C9.61941 10.4111 9.6192 10.4109 9.619 10.4107L8.49542 11.5498C8.50534 11.5596 8.51539 11.5693 8.52556 11.5788L9.61962 10.4113ZM15.8013 4.37892C16.0813 4.67236 16.2351 4.83583 16.3279 4.96331C16.4073 5.07234 16.3667 5.05597 16.368 4.98075L17.9678 5.00841C17.9749 4.59682 17.805 4.27366 17.6213 4.02139C17.451 3.78756 17.2078 3.53522 16.9587 3.27423L15.8013 4.37892ZM16.8998 6.70753C17.1578 6.45486 17.4095 6.21077 17.5876 5.98281C17.7798 5.73698 17.9607 5.41987 17.9678 5.00841L16.368 4.98075C16.3693 4.90565 16.4103 4.8909 16.327 4.99749C16.2297 5.12196 16.0703 5.28038 15.7803 5.56438L16.8998 6.70753ZM14.4606 4.30148C14.7639 3.99402 14.9352 3.82285 15.0703 3.71873C15.1866 3.62905 15.1757 3.66984 15.1044 3.66927L15.1171 2.06932C14.6874 2.06591 14.3538 2.25081 14.0935 2.45151C13.8518 2.63775 13.5925 2.9032 13.3215 3.17789L14.4606 4.30148ZM16.8941 3.20657C16.6279 2.92765 16.373 2.65804 16.1345 2.46792C15.8774 2.26298 15.5468 2.07273 15.1171 2.06932L15.1044 3.66927C15.033 3.66871 15.0226 3.62768 15.1372 3.71904C15.2704 3.82522 15.4387 3.999 15.7367 4.31126L16.8941 3.20657ZM8.96459 7.59496C8.82923 7.73218 8.64795 7.90575 8.5259 8.12993L9.93113 8.895C9.92075 8.91406 9.91465 8.91711 9.93926 8.88927C9.97002 8.85445 10.0145 8.80893 10.1037 8.71854L8.96459 7.59496ZM9.87963 9.1328C9.9059 9.00925 9.91925 8.94785 9.93124 8.90366C9.94073 8.86868 9.94137 8.87585 9.93104 8.89515L8.5203 8.1403C8.39951 8.36605 8.35444 8.61274 8.31462 8.8L9.87963 9.1328ZM8.52452 8.13247L8.52168 8.13773L9.92967 8.89772L9.9325 8.89246L8.52452 8.13247ZM11.3589 9.89426C11.27 9.98132 11.2252 10.0248 11.1909 10.055C11.1635 10.0791 11.1658 10.0738 11.1832 10.0642L11.9536 11.4666C12.1727 11.3462 12.3427 11.1703 12.4784 11.0374L11.3589 9.89426ZM11.3042 11.6807C11.4912 11.6371 11.7319 11.5878 11.9507 11.4681L11.1831 10.0643C11.2007 10.0547 11.206 10.0557 11.1697 10.0663C11.1248 10.0793 11.0628 10.0941 10.9404 10.1226L11.3042 11.6807ZM11.1837 10.064L11.1822 10.0648L11.9516 11.4676L11.9531 11.4668L11.1837 10.064ZM16.399 6.10097L13.8984 3.60094L12.7672 4.73243L15.2677 7.23246L16.399 6.10097ZM10.8333 16.7001H9.16667V18.3001H10.8333V16.7001ZM3.3 10.8334V9.16672H1.7V10.8334H3.3ZM9.16667 3.30005H11.3235V1.70005H9.16667V3.30005ZM16.7 9.55887V10.8334H18.3V9.55887H16.7ZM9.16667 16.7001C7.5727 16.7001 6.45771 16.6984 5.61569 16.5851C4.79669 16.475 4.35674 16.2728 4.042 15.9581L2.91063 17.0894C3.5722 17.751 4.40607 18.0369 5.4025 18.1709C6.37591 18.3018 7.61793 18.3001 9.16667 18.3001V16.7001ZM1.7 10.8334C1.7 12.3821 1.6983 13.6241 1.82917 14.5976C1.96314 15.594 2.24905 16.4279 2.91063 17.0894L4.042 15.9581C3.72726 15.6433 3.52502 15.2034 3.41491 14.3844C3.3017 13.5423 3.3 12.4273 3.3 10.8334H1.7ZM10.8333 18.3001C12.3821 18.3001 13.6241 18.3018 14.5975 18.1709C15.5939 18.0369 16.4278 17.751 17.0894 17.0894L15.958 15.9581C15.6433 16.2728 15.2033 16.475 14.3843 16.5851C13.5423 16.6984 12.4273 16.7001 10.8333 16.7001V18.3001ZM16.7 10.8334C16.7 12.4274 16.6983 13.5423 16.5851 14.3844C16.475 15.2034 16.2727 15.6433 15.958 15.9581L17.0894 17.0894C17.7509 16.4279 18.0369 15.594 18.1708 14.5976C18.3017 13.6241 18.3 12.3821 18.3 10.8334H16.7ZM3.3 9.16672C3.3 7.57275 3.3017 6.45776 3.41491 5.61574C3.52502 4.79674 3.72726 4.35679 4.042 4.04205L2.91063 2.91068C2.24905 3.57225 1.96314 4.40612 1.82917 5.40255C1.6983 6.37596 1.7 7.61798 1.7 9.16672H3.3ZM9.16667 1.70005C7.61793 1.70005 6.37591 1.69835 5.4025 1.82922C4.40607 1.96319 3.5722 2.24911 2.91063 2.91068L4.042 4.04205C4.35674 3.72731 4.79669 3.52507 5.61569 3.41496C6.45771 3.30175 7.5727 3.30005 9.16667 3.30005V1.70005Z"
                                fill="#818CF8"
                              />
                            </svg>
                          </button>
                          <button
                            className="p-2 rounded-full bg-white group hover:bg-red-600 transition-all"
                            onClick={() => remove(l.id)}
                            title="Delete"
                          >
                            <svg
                              className="w-5 h-5 cursor-pointer text-red-500 group-hover:text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M6 2a1 1 0 011-1h6a1 1 0 011 1v1h4a1 1 0 110 2h-1v11a2 2 0 01-2 2H5a2 2 0 01-2-2V5H2a1 1 0 110-2h4V2zm2 5a1 1 0 10-2 0v7a1 1 0 102 0V7zm4 0a1 1 0 10-2 0v7a1 1 0 102 0V7z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between p-3">
          <div>
            Page: {ledgerPage} / {Math.ceil(ledgerCount / ledgerLimit)}
          </div>
          <div>
            <button
              className="px-2 py-1 border rounded mr-2 cursor-pointer"
              disabled={ledgerPage === 1}
              onClick={() => setLedgerPage(ledgerPage - 1)}
            >
              Prev
            </button>
            <button
              className="px-2 py-1 border rounded cursor-pointer"
              disabled={ledgerPage >= Math.ceil(ledgerCount / ledgerLimit)}
              onClick={() => setLedgerPage(ledgerPage + 1)}
            >
              Next
            </button>
          </div>
          <div>
            <label>
              Show
              <select
                className="mx-2 border rounded px-1 cursor-pointer"
                value={ledgerLimit}
                onChange={(e) => {
                  setLedgerLimit(Number(e.target.value));
                  setLedgerPage(1);
                }}
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              per page
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LedgerManager;
