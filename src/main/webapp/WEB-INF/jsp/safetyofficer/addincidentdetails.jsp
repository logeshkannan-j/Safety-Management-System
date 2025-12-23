<%@ page language="java" contentType="text/html; charset=UTF-8"
	pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Insert title here</title>
<style>
body {
	background: #f4f6f9;
}

.card {
	margin-top: 30px;
	border-radius: 15px;
	box-shadow: 0 3px 10px rgba(0, 0, 0, 0.2);
}

.form-label {
	font-weight: 600;
}
</style>

</head>
<body>
	<jsp:include page="safetyofficermenu.jsp"></jsp:include>
	<jsp:include page="safetyofficerbanner.jsp"></jsp:include>
	<div class="container">
		<div class="card p-4">
			<h1 class="text-black" style="text-align: center; margin-top: 50px;">Incident
				Reporting Form</h1>
			<form action="incidentdb" method="post" enctype="multipart/form-data">
				<div class="row mb-3">
					<div class="col-md-3">
						<label class="form-label">Date of Incident</label> <input
							type="date" name="date" class="form-control" required>
					</div>
					<div class="col-md-6">
						<label class="form-label">Time of Incident</label> <input
							type="time" name="time" class="form-control" required>
					</div>
				</div>
				<div class="mb-3">
					<label class="form-label">Location (Block / Floor / Area)</label> <input
						type="text" name="location" class="form-control"
						placeholder="Ex: Block-3, 5th Floor, Corridor Area" required>
				</div>
				<div class="mb-3">
					<label class="form-label">Description of Incident</label>
					<textarea name="description" rows="3" class="form-control"
						placeholder="Describe what happened..." required></textarea>
				</div>
				<div class="mb-3">
					<label class="form-label">Category</label> <select name="category"
						class="form-select" required>
						<option value="">-- Select Category --</option>
						<option>Electrical</option>
						<option>MEP</option>
						<option>Civil</option>
						<option>Scaffolding</option>
						<option>General</option>
					</select>
				</div>
				<div class="mb-3">
					<label class="form-label">Injury?</label><br>
					<div class="form-check form-check-inline">
						<input class="form-check-input" type="radio" name="injury"
							value="Yes" required> <label class="form-check-label">Yes</label>
					</div>
					<div class="form-check form-check-inline">
						<input class="form-check-input" type="radio" name="injury"
							value="No"> <label class="form-check-label">No</label>
					</div>
				</div>
				<div class="mb-3">
					<label class="form-label">Upload Photos (Multiple Images
						Allowed)</label> 
						<input type="file" name="images" class="form-control" multiple required>
				</div>
				<div class="mb-3">
					<label class="form-label">Uploaded By</label> <input type="text"
						name="uploadedby" class="form-control"
						value="${sessionScope.OFFICER_NAME}" readonly>
				</div>
				<div class="mb-3">
					<label class="form-label">Contact Number</label> <input type="text"
						name="contactno" class="form-control"
						placeholder="Enter your mobile number" required>
				</div>
				<div class="mb-3">
					<label class="form-label">Witness Details</label> <input
						type="text" name="witnessdetails" class="form-control"
						placeholder="Name & contact of witness">
				</div>
				<div class="mb-3">
					<label class="form-label">Action Taken Immediately</label>
					<textarea name="actiontaken" rows="2" class="form-control"
						placeholder="Enter immediate action taken..." required></textarea>
				</div>
				<input type="hidden" name="status" value="Pending">
				<!-- Submit -->
				<div class="text-center mt-4">
					<button type="submit" class="btn btn-primary px-4">Submit
						Incident</button>
				</div>

			</form>
		</div>
	</div>
</body>
</html>