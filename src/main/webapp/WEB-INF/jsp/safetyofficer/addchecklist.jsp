<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Add Fire Extinguisher Checklist</title>

<style>
.card {
    width: 450px;
    margin: 30px auto;
    background: white;
    padding: 25px;
    border-radius: 15px;
    box-shadow: 0 4px 10px rgba(0,0,0,0.2);
}
h2 {
    text-align: center;
    color: #333;
}
label {
    font-size: 16px;
    margin-top: 12px;
}
select {
    width: 100%;
    padding: 8px;
    margin-top: 5px;
    border-radius: 6px;
}
.btn {
    width: 100%;
    padding: 10px;
    margin-top: 20px;
    background: #007bff;
    color: white;
    border-radius: 8px;
    border: none;
}
</style>

</head>
<body>

<jsp:include page="safetyofficermenu.jsp"></jsp:include>
<jsp:include page="safetyofficerbanner.jsp"></jsp:include>

<div class="card">
<h2>Fire Extinguisher Checklist</h2>

<form action="/safetyofficer/savechecklist" method="post">

    <label>Location:</label>
    <input type="text" name="location" required class="form-control"><br>

    <label>Pressure gauge in green</label>
    <select name="pressureGauge">
        <option value="OK">OK</option>
        <option value="NOT OK">Not OK</option>
        <option value="N/A">N/A</option>
    </select>

    <label>Pin & seal available</label>
    <select name="pinSeal">
        <option value="OK">OK</option>
        <option value="NOT OK">Not OK</option>
        <option value="N/A">N/A</option>
    </select>

    <label>Hose condition OK</label>
    <select name="hoseCondition">
        <option value="OK">OK</option>
        <option value="NOT OK">Not OK</option>
        <option value="N/A">N/A</option>
    </select>

    <label>Mounted properly</label>
    <select name="mounting">
        <option value="OK">OK</option>
        <option value="NOT OK">Not OK</option>
        <option value="N/A">N/A</option>
    </select>

    <label>Validity / Expiry OK</label>
    <select name="validity">
        <option value="OK">OK</option>
        <option value="NOT OK">Not OK</option>
        <option value="N/A">N/A</option>
    </select>

    <button class="btn" type="submit">Submit</button>

</form>
</div>

</body>
</html>
