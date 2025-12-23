package com.safety.safetysystem.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;

@Entity
public class Officers {
	
	@Id
	@GeneratedValue
	  private int sid;
	  private String name;
	  private String dateofbirth;
	  private String gender;
	  private String address;
	  private String mobileno;
	  private String emergencycontactpersonname;
	  private String  emergencycontactnum;
	  private String bloodgroup;
	  private String qualification;
	  private String  designation;
	  private String experience ;
	  private String  currentsalary;
	  public String getCurrentsalary() {
		return currentsalary;
	  }
	  public void setCurrentsalary(String currentsalary) {
		this.currentsalary = currentsalary;
	  }
	  public String getExperience() {
		return experience;
	  }
	  public void setExperience(String experience) {
		this.experience = experience;
	  }
	  public String getDesignation() {
		return designation;
	  }
	  public void setDesignation(String designation) {
		this.designation = designation;
	  }
	  public String getQualification() {
		return qualification;
	  }
	  public void setQualification(String qualification) {
		this.qualification = qualification;
	  }
	  public String getBloodgroup() {
		return bloodgroup;
	  }
	  public void setBloodgroup(String bloodgroup) {
		this.bloodgroup = bloodgroup;
	  }
	  public String getEmergencycontactnum() {
		return emergencycontactnum;
	  }
	  public void setEmergencycontactnum(String emergencycontactnum) {
		this.emergencycontactnum = emergencycontactnum;
	  }
	  public String getEmergencycontactpersonname() {
		return emergencycontactpersonname;
	  }
	  public void setEmergencycontactpersonname(String emergencycontactpersonname) {
		this.emergencycontactpersonname = emergencycontactpersonname;
	  }
	  public String getMobileno() {
		return mobileno;
	  }
	  public void setMobileno(String mobileno) {
		this.mobileno = mobileno;
	  }
	  public String getAddress() {
		return address;
	  }
	  public void setAddress(String address) {
		this.address = address;
	  }
	  public String getGender() {
		return gender;
	  }
	  public void setGender(String gender) {
		this.gender = gender;
	  }
	  public String getDateofbirth() {
		return dateofbirth;
	  }
	  public void setDateofbirth(String dateofbirth) {
		this.dateofbirth = dateofbirth;
	  }
	  public String getName() {
		return name;
	  }
	  public void setName(String name) {
		this.name = name;
	  }
	  public int getSid() {
		return sid;
	  }
	  public  void setSid(int sid) {
		this.sid = sid;
	  }


}
